/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { countsOf, type PlannedCounts } from './check.js';
import { isRecord, ProviderFailure, readCommonError, rejected, unknownOutcome, unreadable, type ProviderErrorReading } from './failure.js';
import { DEFAULT_HTTP_OPTIONS, type HttpAnswer, type ProviderHttp } from './http.js';
import { base64Length, base64Of, describeBytes, plannedItems, readMedia, type MediaInspector, type PlannedItem } from './media.js';
import type { ModuleCheckResult, ModulePollState, OutputLocation, ProviderModule, VideoLocation } from './module.js';
import { promptLanguage, sharedPromptName, writePromptNames, type PromptContext } from './prompt.js';
import type { CatalogMode, CatalogModel, CatalogParameter, CatalogProvider, CheckRequest, ImageFormat, ModeId, Params, ParamValue, PlannedMedia, PromptInput, PromptPart, ProviderErrorCode, SubmitRequest, TaskRef } from '../common/basehalfProviderTypes.js';

/**
 * Kling's video and image models on its new API, where the model is part of
 * the path (D59, D64; `docs/specs/providers/kling.md`, which records the pages
 * each fact comes from). One API key as a bearer token; images inline as
 * plain base64; tasks asked about at `GET /tasks`; no cancellation.
 */

type KlingModelId = 'kling-4.0' | 'kling-4.0-flash' | 'kling-3.0-turbo' | 'kling-3.0' | 'kling-3.0-omni' | 'kling-o1' | 'kling-2.6' | 'kling-2.5-turbo';
type Resolution = '720p' | '1080p' | '4k';
type KlingImageModelId = 'kling-image-4.0' | 'kling-image-3.0-omni' | 'kling-image-3.0' | 'kling-image-o1';
type ImageResolution = '1k' | '2k' | '4k';

// --- labels -------------------------------------------------------------------------------------

/** Every label of the catalog entry, in one table so that they can be translated later. */
const LABELS = Object.freeze({
	provider: 'Kling',
	regions: Object.freeze({ cn: 'China', intl: 'International' }),
	apiKey: 'API Key',
	modes: Object.freeze({ frames: 'Frames', reference: 'References' }),
	resolution: 'Resolution',
	resolutions: Object.freeze<Record<Resolution, string>>({ '720p': '720p', '1080p': '1080p', '4k': '4K' }),
	ratio: 'Ratio',
	ratioTooltip: 'The shape of the video. A video made from a start frame takes the shape of the frame.',
	duration: 'Duration',
	sound: 'Sound',
	count: 'Images',
	adaptive: 'Adaptive',
	imageResolutions: Object.freeze<Record<ImageResolution, string>>({ '1k': '1K', '2k': '2K', '4k': '4K' }),
	imageModels: Object.freeze<Record<KlingImageModelId, { readonly label: string; readonly description: string; readonly ratioTooltip?: string }>>({
		'kling-image-4.0': {
			label: 'Kling Image 4.0',
			description: 'From the prompt alone or up to 10 reference images: 1 to 9 images at 2K or 4K.',
			ratioTooltip: 'The shape of the image. Adaptive lets Kling choose it from the prompt and the reference images.'
		},
		'kling-image-3.0-omni': {
			label: 'Kling Image 3.0 Omni',
			description: 'From the prompt alone or up to 10 reference images: 1 to 9 images at up to 4K.',
			ratioTooltip: 'The shape of the image. Adaptive lets Kling choose it from the prompt and the reference images.'
		},
		'kling-image-3.0': {
			label: 'Kling Image 3.0',
			description: 'From the prompt alone or one reference image: 1 to 9 images at 1K or 2K.'
		},
		'kling-image-o1': {
			label: 'Kling Image O1',
			description: 'From the prompt alone or up to 10 reference images, keeping their details and style: 1 to 9 images at 1K or 2K.',
			ratioTooltip: 'The shape of the image. Adaptive lets Kling choose it from the reference images, and needs one.'
		}
	}),
	models: Object.freeze<Record<KlingModelId, { readonly label: string; readonly description: string }>>({
		'kling-4.0': {
			label: 'Kling 4.0',
			description: 'Text, frames, or up to ten reference images to video of 3 to 30 seconds up to 4K, always with sound.'
		},
		'kling-4.0-flash': {
			label: 'Kling 4.0 Flash',
			description: 'Text, a start frame, or up to ten reference images to video of 3 to 20 seconds at 720p, always with sound.'
		},
		'kling-3.0-turbo': {
			label: 'Kling 3.0 Turbo',
			description: 'Text or a start frame to video of 3 to 15 seconds at 720p or 1080p, always with sound.'
		},
		'kling-3.0': {
			label: 'Kling 3.0',
			description: 'Text or frames to video of 3 to 15 seconds up to 4K, with sound when asked.'
		},
		'kling-3.0-omni': {
			label: 'Kling 3.0 Omni',
			description: 'Text, frames, or up to seven reference images to video of 3 to 15 seconds up to 4K, with sound when asked.'
		},
		'kling-o1': {
			label: 'Kling O1',
			description: 'Text, frames, or up to seven reference images to silent video at 720p or 1080p: 5 or 10 seconds in Frames mode, 3 to 10 with references.'
		},
		'kling-2.6': {
			label: 'Kling 2.6',
			description: 'Text or frames to video of 5 or 10 seconds at 720p or 1080p; sound and an end frame need 1080p.'
		},
		'kling-2.5-turbo': {
			label: 'Kling 2.5 Turbo',
			description: 'Text or frames to silent video of 5 or 10 seconds at 720p or 1080p; an end frame needs 1080p.'
		}
	})
});

// --- the models ---------------------------------------------------------------------------------

/** The longest prompt of a model that counts English characters and others apart: their shares add up to at most 1. */
interface MixedLength {
	readonly english: number;
	readonly other: number;
}

interface KlingModel {
	/** The catalog id, which is also the id Kling takes in the path, in both regions. */
	readonly id: KlingModelId;
	/** Where Frames is sent. `split`: `/text-to-video/<id>` and `/image-to-video/<id>`; `omni`: `/omni-video/<id>`. */
	readonly frames: 'split' | 'omni';
	/** Whether a frame's item has an id, which the prompt names it by. */
	readonly framesNamed: boolean;
	readonly endFrame: boolean;
	/** The most images of References mode, which is sent to `/omni-video/<id>`; 0 for a model without it. */
	readonly references: number;
	readonly resolutions: readonly Resolution[];
	readonly defaultResolution: Resolution;
	readonly ratios: readonly string[];
	readonly duration: { readonly min: number; readonly max: number; readonly step: number };
	readonly imageMaxBytes: number;
	readonly promptRequired: 'always' | 'withoutMedia';
	readonly promptMixedLength?: MixedLength;
	/** `setting`: the Sound parameter; `always`: sound without a setting; `never`: silent. */
	readonly sound: 'setting' | 'always' | 'never';
	readonly promptMaxLength: number;
	/** The prompt's limit with a start frame, where it is lower. */
	readonly promptMaxLengthWithFrame?: number;
	/** The only durations of Frames mode, where the parameter allows more. */
	readonly framesDurations?: readonly number[];
	readonly soundOnlyAt1080p?: boolean;
	readonly endFrameOnlyAt1080p?: boolean;
	readonly endFrameOnlySilent?: boolean;
}

const MEGABYTE = 1024 * 1024;
/** Kling's largest images: 50 MB on the models before 4.0, 30 MB on 4.0. */
const IMAGE_MAX_BYTES = 50 * MEGABYTE;
const IMAGE_4_MAX_BYTES = 30 * MEGABYTE;
const RATIOS: readonly string[] = Object.freeze(['16:9', '9:16', '1:1']);
const RATIOS_4: readonly string[] = Object.freeze(['16:9', '9:16', '1:1', '4:3', '3:4', '21:9']);
/** "English-only input supports up to 26,000 characters, and non-English-only input supports up to 11,000." */
const PROMPT_4: MixedLength = Object.freeze({ english: 26_000, other: 11_000 });

const MODELS: readonly KlingModel[] = Object.freeze([
	{
		id: 'kling-4.0', frames: 'split', framesNamed: true, endFrame: true, references: 10,
		resolutions: ['720p', '1080p', '4k'], defaultResolution: '1080p', ratios: RATIOS_4, duration: { min: 3, max: 30, step: 1 }, sound: 'always',
		imageMaxBytes: IMAGE_4_MAX_BYTES, promptRequired: 'always', promptMaxLength: PROMPT_4.english, promptMixedLength: PROMPT_4
	},
	{
		id: 'kling-4.0-flash', frames: 'split', framesNamed: false, endFrame: false, references: 10,
		resolutions: ['720p'], defaultResolution: '720p', ratios: RATIOS_4, duration: { min: 3, max: 20, step: 1 }, sound: 'always',
		imageMaxBytes: IMAGE_4_MAX_BYTES, promptRequired: 'always', promptMaxLength: PROMPT_4.english, promptMixedLength: PROMPT_4
	},
	{
		id: 'kling-3.0-turbo', frames: 'split', framesNamed: false, endFrame: false, references: 0,
		resolutions: ['720p', '1080p'], defaultResolution: '720p', ratios: RATIOS, duration: { min: 3, max: 15, step: 1 }, sound: 'always',
		imageMaxBytes: IMAGE_MAX_BYTES, promptRequired: 'withoutMedia', promptMaxLength: 3072, promptMaxLengthWithFrame: 2500
	},
	{
		id: 'kling-3.0', frames: 'split', framesNamed: false, endFrame: true, references: 0,
		resolutions: ['720p', '1080p', '4k'], defaultResolution: '720p', ratios: RATIOS, duration: { min: 3, max: 15, step: 1 }, sound: 'setting',
		imageMaxBytes: IMAGE_MAX_BYTES, promptRequired: 'withoutMedia', promptMaxLength: 3072
	},
	{
		id: 'kling-3.0-omni', frames: 'omni', framesNamed: true, endFrame: true, references: 7,
		resolutions: ['720p', '1080p', '4k'], defaultResolution: '720p', ratios: RATIOS, duration: { min: 3, max: 15, step: 1 }, sound: 'setting',
		imageMaxBytes: IMAGE_MAX_BYTES, promptRequired: 'withoutMedia', promptMaxLength: 3072
	},
	{
		id: 'kling-o1', frames: 'omni', framesNamed: true, endFrame: true, references: 7,
		resolutions: ['720p', '1080p'], defaultResolution: '720p', ratios: RATIOS, duration: { min: 3, max: 10, step: 1 }, sound: 'never',
		imageMaxBytes: IMAGE_MAX_BYTES, promptRequired: 'withoutMedia', promptMaxLength: 2500, framesDurations: [5, 10]
	},
	{
		id: 'kling-2.6', frames: 'split', framesNamed: false, endFrame: true, references: 0,
		resolutions: ['720p', '1080p'], defaultResolution: '720p', ratios: RATIOS, duration: { min: 5, max: 10, step: 5 }, sound: 'setting',
		imageMaxBytes: IMAGE_MAX_BYTES, promptRequired: 'withoutMedia', promptMaxLength: 2500,
		soundOnlyAt1080p: true, endFrameOnlyAt1080p: true, endFrameOnlySilent: true
	},
	{
		id: 'kling-2.5-turbo', frames: 'split', framesNamed: false, endFrame: true, references: 0,
		resolutions: ['720p', '1080p'], defaultResolution: '720p', ratios: RATIOS, duration: { min: 5, max: 10, step: 5 }, sound: 'never',
		imageMaxBytes: IMAGE_MAX_BYTES, promptRequired: 'withoutMedia', promptMaxLength: 2500, endFrameOnlyAt1080p: true
	}
]);

const NO_INPUTS = Object.freeze({ min: 0, max: 0 });
const IMAGE_LIMITS = Object.freeze({
	// JPEG and PNG only; the window draws other images to PNG.
	imageFormats: Object.freeze(['png', 'jpeg']) as readonly ImageFormat[],
	imageMinSide: 300,
	imageAspect: Object.freeze([0.4, 2.5]) as readonly [number, number]
});

function declareModes(model: KlingModel): CatalogMode[] {
	const limits = { ...IMAGE_LIMITS, imageMaxBytes: model.imageMaxBytes };
	const modes: CatalogMode[] = [{
		id: 'frames',
		label: LABELS.modes.frames,
		inputs: { startFrame: 'optional', endFrame: model.endFrame ? 'optional' : 'none', images: NO_INPUTS, videos: NO_INPUTS, audios: NO_INPUTS, source: 'none' },
		limits
	}];
	if (model.references) {
		modes.push({
			id: 'reference',
			label: LABELS.modes.reference,
			inputs: { startFrame: 'none', endFrame: 'none', images: { min: 1, max: model.references }, videos: NO_INPUTS, audios: NO_INPUTS, source: 'none' },
			limits
		});
	}
	return modes;
}

function declareParameters(model: KlingModel): CatalogParameter[] {
	const parameters: CatalogParameter[] = [
		{
			name: 'resolution',
			label: LABELS.resolution,
			kind: 'choice',
			options: model.resolutions.map(resolution => ({ value: resolution, label: LABELS.resolutions[resolution] })),
			default: model.defaultResolution
		},
		{
			name: 'ratio',
			label: LABELS.ratio,
			tooltip: LABELS.ratioTooltip,
			kind: 'choice',
			display: 'ratio',
			options: model.ratios.map(ratio => ({ value: ratio, label: ratio })),
			default: '16:9',
			// A video made from a start frame takes the frame's shape; no aspect ratio is sent then.
			setByStartFrame: true
		},
		{ name: 'duration', label: LABELS.duration, kind: 'integer', unit: 'seconds', ...model.duration, default: 5 }
	];
	if (model.sound === 'setting') {
		parameters.push({ name: 'sound', label: LABELS.sound, kind: 'boolean', default: false });
	}
	return parameters;
}

function declareModel(model: KlingModel): CatalogModel {
	return {
		id: model.id,
		kind: 'video',
		label: LABELS.models[model.id].label,
		description: LABELS.models[model.id].description,
		providerModels: { cn: model.id, intl: model.id },
		prompt: { required: model.promptRequired, maxLength: model.promptMaxLength },
		modes: declareModes(model),
		// The models with references also read videos, which Kling takes only by a web address.
		...(model.references ? { addressOnly: ['videos'] as const } : {}),
		parameters: declareParameters(model)
	};
}

// --- the image models ---------------------------------------------------------------------------

interface KlingImageModel {
	/** The catalog id. */
	readonly id: KlingImageModelId;
	/** The id Kling takes in the path, the same in both regions. */
	readonly pathId: string;
	readonly maxReferences: number;
	readonly referenceMaxBytes: number;
	readonly resolutions: readonly ImageResolution[];
	readonly defaultResolution: ImageResolution;
	/** Whether Adaptive (Kling's `auto`) is a choice, and whether it needs a reference image. */
	readonly adaptive: 'none' | 'withReference' | 'always';
	readonly defaultRatio: string;
	readonly promptMaxLength: number;
	/** The longest prompt by the number of references, where English characters and others count apart. */
	readonly promptMixedLength?: (references: number) => MixedLength;
}

/** The image models, after the video models (kling.md, "Image catalog"). */
const IMAGE_MODELS: readonly KlingImageModel[] = Object.freeze([
	{
		id: 'kling-image-4.0', pathId: 'kling-4.0', maxReferences: 10, referenceMaxBytes: 30 * MEGABYTE,
		resolutions: ['2k', '4k'], defaultResolution: '2k', adaptive: 'always', defaultRatio: 'adaptive',
		promptMaxLength: 50_000, promptMixedLength: references => references > 7 ? { english: 10_000, other: 4_200 } : { english: 50_000, other: 21_000 }
	},
	{
		id: 'kling-image-3.0-omni', pathId: 'kling-3.0-omni', maxReferences: 10, referenceMaxBytes: 10 * MEGABYTE,
		resolutions: ['1k', '2k', '4k'], defaultResolution: '1k', adaptive: 'always', defaultRatio: '16:9', promptMaxLength: 2500
	},
	{
		id: 'kling-image-3.0', pathId: 'kling-3.0', maxReferences: 1, referenceMaxBytes: 10 * MEGABYTE,
		resolutions: ['1k', '2k'], defaultResolution: '1k', adaptive: 'none', defaultRatio: '16:9', promptMaxLength: 2500
	},
	{
		id: 'kling-image-o1', pathId: 'kling-image-o1', maxReferences: 10, referenceMaxBytes: 10 * MEGABYTE,
		resolutions: ['1k', '2k'], defaultResolution: '1k', adaptive: 'withReference', defaultRatio: '16:9', promptMaxLength: 2500
	}
]);

const IMAGE_RATIOS: readonly string[] = Object.freeze(['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9']);
const IMAGE_MAX_COUNT = 9;

function declareImageModel(model: KlingImageModel): CatalogModel {
	const text = LABELS.imageModels[model.id];
	const ratios = IMAGE_RATIOS.map(ratio => ({ value: ratio, label: ratio }));
	const parameters: CatalogParameter[] = [
		{
			name: 'ratio',
			label: LABELS.ratio,
			...(text.ratioTooltip ? { tooltip: text.ratioTooltip } : {}),
			kind: 'choice',
			display: 'ratio',
			options: model.adaptive === 'none' ? ratios : [...ratios, { value: 'adaptive', label: LABELS.adaptive }],
			default: model.defaultRatio
		},
		{
			name: 'resolution',
			label: LABELS.resolution,
			kind: 'choice',
			options: model.resolutions.map(resolution => ({ value: resolution, label: LABELS.imageResolutions[resolution] })),
			default: model.defaultResolution
		},
		{ name: 'count', label: LABELS.count, kind: 'integer', min: 1, max: IMAGE_MAX_COUNT, step: 1, default: 1 }
	];
	return {
		id: model.id,
		kind: 'image',
		label: text.label,
		description: text.description,
		providerModels: { cn: model.pathId, intl: model.pathId },
		prompt: { required: 'always', maxLength: model.promptMaxLength },
		modes: [{
			id: 'reference',
			label: LABELS.modes.reference,
			inputs: { startFrame: 'none', endFrame: 'none', images: { min: 0, max: model.maxReferences }, videos: NO_INPUTS, audios: NO_INPUTS, source: 'none' },
			limits: { ...IMAGE_LIMITS, imageMaxBytes: model.referenceMaxBytes }
		}],
		parameters,
		outputFormat: 'png'
	};
}

const PROVIDER = Object.freeze<CatalogProvider>({
	id: 'kling',
	label: LABELS.provider,
	regions: [
		{ id: 'cn', label: LABELS.regions.cn, baseUrl: 'https://api-beijing.klingai.com', console: 'https://klingai.com/dev/api-key' },
		{ id: 'intl', label: LABELS.regions.intl, baseUrl: 'https://api-singapore.klingai.com', console: 'https://kling.ai/dev/api-key' }
	],
	credentials: [{ id: 'apiKey', label: LABELS.apiKey }],
	models: [...MODELS.map(declareModel), ...IMAGE_MODELS.map(declareImageModel)]
});

function imageModelOf(id: string): KlingImageModel | undefined {
	return IMAGE_MODELS.find(entry => entry.id === id);
}

function modelOf(id: string): KlingModel {
	const model = MODELS.find(entry => entry.id === id);
	if (!model) {
		throw rejected(`Kling has no model "${id}".`);
	}
	return model;
}

function labelOf(model: KlingModel): string {
	return LABELS.models[model.id].label;
}

// --- errors -------------------------------------------------------------------------------------

/**
 * Kling's error codes (api/get-started/error-codes) with what the user can
 * do. A code without a contract code is read by its HTTP status: 1202 and
 * 1203 are a refused create or an unknown task, 5000 to 5002 an unknown
 * outcome or an error to ask again after.
 */
const ERROR_CODES: ReadonlyMap<number, { readonly code?: ProviderErrorCode; readonly text: string }> = new Map([
	[1000, { code: 'auth', text: 'Kling refused the API key. Check it in Providers.' }],
	[1001, { code: 'auth', text: 'Kling received no API key. Set it in Providers.' }],
	[1002, { code: 'auth', text: 'Kling refused the API key as invalid. Check it in Providers.' }],
	[1003, { code: 'auth', text: 'Kling does not accept the API key yet.' }],
	[1004, { code: 'auth', text: 'The Kling API key has expired. Make a new one in the Kling console.' }],
	[1100, { code: 'rejected', text: 'The Kling account is in an abnormal state. Check it in the Kling console.' }],
	[1101, { code: 'balance', text: 'The Kling account is in arrears. Add funds in the Kling console.' }],
	[1102, { code: 'balance', text: 'The Kling resource package is used up or has expired. Buy more in the Kling console.' }],
	[1103, { code: 'rejected', text: 'The Kling account may not use this model or API.' }],
	[1200, { code: 'rejected', text: 'Kling refused the request as invalid.' }],
	[1201, { code: 'rejected', text: 'Kling refused a setting or an input of the request.' }],
	[1202, { text: 'Kling does not take this request.' }],
	[1203, { text: 'Kling does not know what the request names, such as the model or the task.' }],
	[1300, { code: 'rejected', text: 'Kling\'s platform policy blocked the request.' }],
	[1301, { code: 'rejected', text: 'Kling\'s content safety refused the prompt or an image.' }],
	[1302, { code: 'rateLimited', text: 'Kling received too many requests from this account. Wait a moment.' }],
	[1303, { code: 'rateLimited', text: 'Kling is already running as many tasks at once as the resource package allows. Wait for one to finish.' }],
	[1304, { code: 'rejected', text: 'Kling\'s IP allow list for the account refused this computer.' }],
	[1305, { code: 'rejected', text: 'The IP allow list of the Kling API key refused this computer.' }],
	[5000, { text: 'Kling had an internal error.' }],
	[5001, { text: 'Kling is unavailable for a while, usually for maintenance.' }],
	[5002, { text: 'Kling timed out, usually because of a backlog.' }]
]);

function codeOf(value: unknown): number | undefined {
	if (typeof value === 'number' && Number.isInteger(value)) {
		return value;
	}
	return typeof value === 'string' && /^\d{1,9}$/.test(value.trim()) ? Number(value.trim()) : undefined;
}

function errorMessage(code: number, said: unknown): string {
	const words = typeof said === 'string' ? said.trim() : '';
	const known = ERROR_CODES.get(code);
	if (!known) {
		return words ? `Kling: ${words} (${code})` : `Kling answered with error ${code}.`;
	}
	return words ? `${known.text} (${code}: ${words})` : `${known.text} (${code})`;
}

/** The failure of a 2xx answer that carries an error code. */
function answeredFailure(code: number, said: unknown, creates: boolean): ProviderFailure {
	const message = errorMessage(code, said);
	const known = ERROR_CODES.get(code)?.code;
	if (known) {
		return new ProviderFailure(known, message);
	}
	if (code === 1202 || code === 1203) {
		return new ProviderFailure(creates ? 'rejected' : 'notFound', message);
	}
	// Kling's own errors and codes its documentation does not list: a task may exist.
	return creates ? unknownOutcome(message) : new ProviderFailure(code >= 5000 && code < 6000 ? 'network' : 'invalidResponse', message);
}

// --- requests -----------------------------------------------------------------------------------

/** An image as Kling takes it: its bytes as plain base64, without a `data:` prefix. */
interface SentImage {
	readonly slot: PlannedItem['slot'];
	readonly base64: string;
}

const CONTENT_TYPES: Readonly<Partial<Record<PlannedItem['slot'], string>>> = Object.freeze({
	startFrame: 'first_frame',
	endFrame: 'last_frame',
	image: 'refer_image'
});

/** Kling lists the JSON content type for every request, a query too. */
const JSON_HEADERS = Object.freeze({ 'Content-Type': 'application/json' });

function contentType(slot: PlannedItem['slot']): string {
	const type = CONTENT_TYPES[slot];
	if (!type) {
		throw rejected('BaseHalf sends Kling images only.');
	}
	return type;
}

/** The path and the JSON of the request that creates the task (kling.md, "Requests"). */
function createRequest(model: KlingModel, mode: ModeId, region: string, params: Params, prompt: string, images: readonly SentImage[]): { readonly path: string; readonly value: unknown } {
	const sentModel = PROVIDER.models.find(entry => entry.id === model.id)?.providerModels[region];
	if (!sentModel) {
		throw rejected(`Kling does not offer ${labelOf(model)} in this region.`);
	}
	const id = encodeURIComponent(sentModel);
	const startFrame = images.some(image => image.slot === 'startFrame');
	const settings: Record<string, ParamValue> = { resolution: params.resolution, duration: params.duration };
	if (!startFrame) {
		// With a start frame, the video takes the frame's shape.
		settings.aspect_ratio = params.ratio;
	}
	if (model.sound === 'setting') {
		settings.audio = params.sound === true ? 'native' : 'off';
	}
	const omni = mode === 'reference' || model.frames === 'omni';
	if (!omni && !startFrame) {
		return { path: `/text-to-video/${id}`, value: { prompt, settings } };
	}
	const named = namesImages(model, mode);
	const contents = [
		...(prompt.trim() ? [{ type: 'prompt', text: prompt }] : []),
		...images.map((image, index) => ({ type: contentType(image.slot), url: image.base64, ...(named ? { id: imageItemId(index, images.length) } : {}) }))
	];
	return { path: `/${omni ? 'omni-video' : 'image-to-video'}/${id}`, value: { contents, settings } };
}

/** Whether the image items of a video request have ids, by which its prompt names them. */
function namesImages(model: KlingModel, mode: ModeId): boolean {
	return mode === 'reference' || model.framesNamed;
}

/**
 * The id of the n-th of `total` image items, from 0 in the order of
 * `contents`: the frames, then the references. With ten images the numbers
 * have two digits, so that no id is a part of another.
 */
function imageItemId(index: number, total: number): string {
	return `image_${String(index + 1).padStart(String(total).length, '0')}`;
}

/** How many image items a request has. */
function imageItemCount(inputs: PlannedMedia): number {
	return (inputs.startFrame ? 1 : 0) + (inputs.endFrame ? 1 : 0) + inputs.images.length;
}

/** The place of a planned image among the image items of a request: the start frame, the end frame, then the references. */
function imageItemIndex(input: PromptInput, inputs: PlannedMedia): number {
	const frames = (inputs.startFrame ? 1 : 0) + (inputs.endFrame ? 1 : 0);
	switch (input.input) {
		case 'startFrame': return 0;
		case 'endFrame': return inputs.startFrame ? 1 : 0;
		default: return frames + (input.index ?? 0);
	}
}

/**
 * The names of the inputs in a prompt (D74; Kling, "Names in the prompt"). An
 * image item with an id is named `@` and the id, which BaseHalf gives every
 * image item that takes one, `image_1` onward in the order of `contents`,
 * frames included. The items of the other calls have no id, and take the
 * shared names.
 */
function writePrompt(prompt: readonly PromptPart[], request: PromptContext): string {
	const language = promptLanguage(prompt);
	const model = MODELS.find(entry => entry.id === request.model);
	const named = model ? namesImages(model, request.mode) : imageModelOf(request.model) !== undefined;
	const total = imageItemCount(request.inputs);
	return writePromptNames(prompt, input => named && (input.input === 'startFrame' || input.input === 'endFrame' || input.input === 'images')
		? `@${imageItemId(imageItemIndex(input, request.inputs), total)}`
		: sharedPromptName(input, language));
}

function createdTaskId(answer: HttpAnswer): string {
	const body = answer.object();
	const code = codeOf(body.code);
	if (code !== undefined && code !== 0) {
		throw answeredFailure(code, body.message, true);
	}
	const id = isRecord(body.data) ? body.data.id : undefined;
	if (typeof id !== 'string' || !id.trim()) {
		throw unknownOutcome('Kling accepted the request but gave no task id BaseHalf can read.');
	}
	return id;
}

/** The task as `GET /tasks` gives it. */
async function askAbout(ref: TaskRef, http: ProviderHttp): Promise<Record<string, unknown>> {
	const answer = await http.request({ method: 'GET', path: '/tasks', query: { task_ids: ref.remoteId }, headers: JSON_HEADERS });
	const body = answer.object();
	const code = codeOf(body.code);
	if (code !== undefined && code !== 0) {
		throw answeredFailure(code, body.message, false);
	}
	if (!Array.isArray(body.data)) {
		throw unreadable('Kling answered about the task in a form BaseHalf cannot read.');
	}
	const tasks = body.data.filter(isRecord);
	const task = tasks.find(entry => entry.id === ref.remoteId) ?? (body.data.length === 1 ? tasks[0] : undefined);
	if (!task) {
		throw new ProviderFailure('notFound', `Kling does not know the task ${ref.remoteId}.`);
	}
	return task;
}

/** The addresses of a task's outputs of one type, in order; not their watermarked ones. */
function outputUrls(task: Record<string, unknown>, type: 'video' | 'image'): string[] {
	const urls: string[] = [];
	for (const output of Array.isArray(task.outputs) ? task.outputs : []) {
		if (isRecord(output) && output.type === type && typeof output.url === 'string' && output.url.trim()) {
			urls.push(output.url.trim());
		}
	}
	return urls;
}

// --- image requests -----------------------------------------------------------------------------

function imageLabelOf(model: KlingImageModel): string {
	return LABELS.imageModels[model.id].label;
}

/** The path and the JSON of an image model's create, its references as plain base64 in order (kling.md, "Image requests"). */
function createImageRequest(model: KlingImageModel, region: string, params: Params, prompt: string, images: readonly string[]): { readonly path: string; readonly value: unknown } {
	const sentModel = PROVIDER.models.find(entry => entry.id === model.id)?.providerModels[region];
	if (!sentModel) {
		throw rejected(`Kling does not offer ${imageLabelOf(model)} in this region.`);
	}
	const contents = [
		{ type: 'prompt', text: prompt },
		...images.map((url, index) => ({ type: 'refer_image', url, id: imageItemId(index, images.length) }))
	];
	const settings = { n: params.count, resolution: params.resolution, aspect_ratio: params.ratio === 'adaptive' ? 'auto' : params.ratio };
	return { path: `/image-generation/${encodeURIComponent(sentModel)}`, value: { contents, settings } };
}

async function submitImage(model: KlingImageModel, request: SubmitRequest, http: ProviderHttp): Promise<string> {
	const images: string[] = [];
	for (const item of plannedItems(request.inputs)) {
		if (item.slot !== 'image') {
			throw rejected(`${imageLabelOf(model)} takes reference images only.`);
		}
		images.push(base64Of(await readMedia(item.media, model.referenceMaxBytes, item.label)));
	}
	const { path, value } = createImageRequest(model, request.region, request.params, request.prompt, images);
	return createdTaskId(await http.create({ method: 'POST', path, body: { kind: 'json', value } }));
}

// --- checks -------------------------------------------------------------------------------------

/** A prompt too long for a model that counts English characters and others apart; one longer than `maxLength` is refused by the declarations already. */
function mixedLengthProblems(label: string, prompt: string, maxLength: number, most: MixedLength | undefined): string[] {
	const characters = [...prompt];
	if (!most || characters.length > maxLength) {
		return [];
	}
	const english = characters.filter(character => character.charCodeAt(0) < 128).length;
	const tooLong = english / most.english + (characters.length - english) / most.other > 1;
	return tooLong ? [`The prompt is too long for ${label}: it takes ${most.english} English characters, or ${most.other} of another language, or a mix in proportion.`] : [];
}

/** The rules between parameters and inputs that the declarations cannot express (kling.md, "Rules between parameters"). */
function ruleProblems(model: KlingModel, request: CheckRequest, counts: PlannedCounts): string[] {
	const problems: string[] = [];
	const label = labelOf(model);
	const { resolution, duration } = request.params;
	const sound = request.params.sound === true;
	const length = [...request.prompt].length;
	problems.push(...mixedLengthProblems(label, request.prompt, model.promptMaxLength, model.promptMixedLength));
	if (model.promptMaxLengthWithFrame !== undefined && counts.startFrame && length > model.promptMaxLengthWithFrame) {
		problems.push(`The prompt is ${length} characters long; with a start frame, ${label} takes at most ${model.promptMaxLengthWithFrame}.`);
	}
	if (model.framesDurations && request.mode === 'frames' && !model.framesDurations.includes(Number(duration))) {
		problems.push(`${label} makes videos of ${model.framesDurations.join(' or ')} seconds in Frames mode.`);
	}
	if (model.soundOnlyAt1080p && sound && resolution !== '1080p') {
		problems.push(`${label} makes sound only at 1080p.`);
	}
	if (model.endFrameOnlyAt1080p && counts.endFrame && resolution !== '1080p') {
		problems.push(`${label} makes a video from start and end frames only at 1080p.`);
	}
	if (model.endFrameOnlySilent && counts.endFrame && sound) {
		problems.push(`${label} makes a video from start and end frames only without sound.`);
	}
	return problems;
}

/** A request whose JSON with empty images, and then its images as base64, is larger than BaseHalf sends. */
function sizeProblems(value: unknown, imageBytes: number): string[] {
	const size = Buffer.byteLength(JSON.stringify(value), 'utf8') + imageBytes;
	const limit = DEFAULT_HTTP_OPTIONS.maxRequestBytes;
	return size > limit ? [`The images make a request of ${describeBytes(size)}; BaseHalf sends at most ${describeBytes(limit)}. Use fewer or smaller images.`] : [];
}

/** A request too large for BaseHalf to send. */
async function fileProblems(model: KlingModel, request: CheckRequest, inputs: PlannedMedia, media: MediaInspector): Promise<string[]> {
	const images: SentImage[] = [];
	let imageBytes = 0;
	for (const item of plannedItems(inputs)) {
		if (CONTENT_TYPES[item.slot] === undefined) {
			continue;
		}
		const facts = await media.inspect(item.media);
		images.push({ slot: item.slot, base64: '' });
		imageBytes += base64Length(facts.bytes);
	}
	return sizeProblems(createRequest(model, request.mode, request.region, request.params, request.prompt, images).value, imageBytes);
}

/** The rules of an image model that its declarations cannot express (kling.md, "Image parameters"), and a request too large to send. */
async function imageProblems(model: KlingImageModel, request: CheckRequest, media: MediaInspector): Promise<string[]> {
	const problems: string[] = [];
	const label = imageLabelOf(model);
	const references = countsOf(request.inputs).images;
	if (model.adaptive === 'withReference' && request.params.ratio === 'adaptive' && references === 0) {
		problems.push(`${label} chooses the shape itself only from reference images; choose a ratio, or connect an image.`);
	}
	problems.push(...mixedLengthProblems(references > 7 ? `${label} with ${references} references` : label, request.prompt, model.promptMaxLength, model.promptMixedLength?.(references)));
	const images: string[] = [];
	let imageBytes = 0;
	for (const item of plannedItems(request.inputs)) {
		imageBytes += base64Length((await media.inspect(item.media)).bytes);
		images.push('');
	}
	problems.push(...sizeProblems(createImageRequest(model, request.region, request.params, request.prompt, images).value, imageBytes));
	return problems;
}

// --- the module ---------------------------------------------------------------------------------

export const KLING: ProviderModule = {
	describe() {
		return PROVIDER;
	},

	headers(credentials) {
		return { Authorization: `Bearer ${credentials.apiKey}` };
	},

	readError(_status, body): ProviderErrorReading | undefined {
		if (!isRecord(body)) {
			return undefined;
		}
		const code = codeOf(body.code);
		if (code === undefined || code === 0) {
			return readCommonError(body);
		}
		const known = ERROR_CODES.get(code)?.code;
		return { message: errorMessage(code, body.message), ...(known ? { code: known } : {}) };
	},

	writePrompt,

	async check(request: CheckRequest, media: MediaInspector): Promise<ModuleCheckResult> {
		const image = imageModelOf(request.model);
		if (image) {
			return { problems: await imageProblems(image, request, media) };
		}
		const model = modelOf(request.model);
		const problems = ruleProblems(model, request, countsOf(request.inputs));
		problems.push(...await fileProblems(model, request, request.inputs, media));
		return { problems };
	},

	async submit(request: SubmitRequest, http: ProviderHttp): Promise<string> {
		const image = imageModelOf(request.model);
		if (image) {
			return submitImage(image, request, http);
		}
		const model = modelOf(request.model);
		const items = plannedItems(request.inputs);
		// A video or audio input is refused before any file is read.
		items.forEach(item => contentType(item.slot));
		const images: SentImage[] = [];
		for (const item of items) {
			images.push({ slot: item.slot, base64: base64Of(await readMedia(item.media, model.imageMaxBytes, item.label)) });
		}
		const { path, value } = createRequest(model, request.mode, request.region, request.params, request.prompt, images);
		const answer = await http.create({ method: 'POST', path, body: { kind: 'json', value } });
		return createdTaskId(answer);
	},

	async poll(ref: TaskRef, http: ProviderHttp): Promise<ModulePollState> {
		const task = await askAbout(ref, http);
		switch (task.status) {
			case 'submitted':
				return { state: 'pending' };
			case 'processing':
				return { state: 'running' };
			case 'succeeded': {
				if (imageModelOf(ref.model)) {
					const outputs: OutputLocation[] = outputUrls(task, 'image').map(url => ({ url }));
					if (!outputs.length) {
						throw unreadable('Kling reports that the task succeeded but gives no address of its images.');
					}
					return { state: 'succeeded', outputs };
				}
				const videoUrl = outputUrls(task, 'video').at(0);
				if (!videoUrl) {
					throw unreadable('Kling reports that the task succeeded but gives no address of its video.');
				}
				return { state: 'succeeded', videoUrl };
			}
			case 'failed':
				return { state: 'failed', message: typeof task.message === 'string' && task.message.trim() ? task.message : 'Kling reports that the task failed.' };
			default:
				throw unreadable(`Kling reports a task state BaseHalf does not know: ${String(task.status).slice(0, 40)}.`);
		}
	},

	async videoLocation(ref: TaskRef, http: ProviderHttp): Promise<VideoLocation> {
		const task = await askAbout(ref, http);
		const url = task.status === 'succeeded' ? outputUrls(task, 'video').at(0) : undefined;
		if (!url) {
			throw unreadable('Kling gives no address of a video for this task.');
		}
		return { url };
	},

	async cancel(): Promise<boolean> {
		// Kling has no cancellation; nothing is sent.
		return false;
	}
};
