/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../../base/common/buffer.js';
import { CancellationToken } from '../../../base/common/cancellation.js';
import { isAbsolute } from '../../../base/common/path.js';
import { CustomProviderDefinitionError, parseCustomProviderDefinition } from '../common/basehalfCustomProviders.js';
import { MAX_SAMPLE_ADDRESS_LENGTH } from '../common/basehalfProviderVoices.js';
import { cachingInspector, checkCounts, checkLimits, checkParams, checkPrompt, countsOf, fitParams, keptLimits, measureItems, outputCount, resolveParams } from './check.js';
import { downloadAddress, downloadFile, fetchSample, MAX_ADDRESS_LENGTH, type DownloadOptions } from './download.js';
import { isRecord, plainMessage, ProviderFailure, rejected, unknownOutcome, unreadable } from './failure.js';
import { BoundHttp, boundToCall, isSampleAddress, parseEndpoint, resolveHttpOptions, type HttpOptions } from './http.js';
import { createMediaInspector, type MediaInspector } from './media.js';
import type { ModulePollState, OutputAddress, OutputLocation, ProviderModule, RefusedOutput, VideoLocation } from './module.js';
import { customProviderModule } from './custom.js';
import { checkPlace, placeFile, type PlaceFileSystem } from './place.js';
import { isPlannedInput, writeSharedPromptNames } from './prompt.js';
import { buildCatalog, MAX_OUTPUTS, PROVIDER_MODULES, validateProvider } from './registry.js';
import { keptVoices, MAX_LISTED_VOICES, voiceOutsideRegion, voiceParameterOf } from './voices.js';
import type {
	CancelResult,
	Catalog,
	CatalogModel,
	CatalogProvider,
	CatalogRegion,
	CheckPayload,
	CheckRequest,
	CheckResult,
	CustomProviderDefinition,
	DownloadRequest,
	DownloadResult,
	Media,
	ModeId,
	ModelKind,
	Output,
	OutputFormat,
	Params,
	ParamValue,
	PlaceRequest,
	PlaceResult,
	PlannedMedia,
	PollState,
	PromptInputSlot,
	PromptPart,
	ProviderAccess,
	ProviderResponse,
	SubmitPayload,
	SubmitRequest,
	SubmitResult,
	TaskRef,
	VoicePreviewRequest,
	VoicePreviewResult,
	VoicesRequest,
	VoicesResult
} from '../common/basehalfProviderTypes.js';

/**
 * The provider commands of BaseHalf (providers, "Requests"). Each
 * answers `{ok: true, value}` or `{ok: false, error}` and never throws; keeps
 * nothing between calls; validates its payload strictly; and dispatches to the
 * provider module by its id (`unknownProvider` for an id no module has).
 * Messages never carry the credentials: every credential value and every
 * credential header value sent is removed from them.
 */
export interface VideoProviderCommandOptions {
	readonly http?: HttpOptions;
	readonly download?: DownloadOptions;
	/** How inputs are measured; the file system by default. */
	readonly inspector?: () => MediaInspector;
	/** How a received file is put in place; Node's file system by default. */
	readonly files?: PlaceFileSystem;
}

const MODE_IDS: ReadonlySet<string> = new Set<ModeId>(['frames', 'reference', 'extend', 'edit', 'lyrics']);
const MODEL_KINDS: ReadonlySet<string> = new Set<ModelKind>(['image', 'video', 'audio']);
const OUTPUT_FORMATS: ReadonlySet<string> = new Set<OutputFormat>(['png', 'jpeg', 'webp', 'mp4', 'mp3', 'wav', 'flac', 'ogg', 'm4a']);
const MAX_PROMPT_CHARACTERS = 1024 * 1024;
/** The most parts a prompt is sent in: its text and its mentions (D74). */
const MAX_PROMPT_PARTS = 4096;
const PROMPT_INPUT_SLOTS: ReadonlySet<string> = new Set<PromptInputSlot>(['startFrame', 'endFrame', 'source', 'images', 'videos', 'audios']);
const MAX_PATH_LENGTH = 4096;

/** How messages name the files of each kind of model: one, several, and one the provider refused without a word. */
const KIND_TEXT: Readonly<Record<ModelKind, { readonly aNoun: string; readonly plural: string; readonly refused: string }>> = Object.freeze({
	image: { aNoun: 'an image', plural: 'images', refused: 'The provider refused this image.' },
	video: { aNoun: 'a video', plural: 'videos', refused: 'The provider refused this video.' },
	audio: { aNoun: 'a sound', plural: 'sounds', refused: 'The provider refused this sound.' }
});

/** What a request names of the catalog. */
interface ResolvableRequest {
	readonly provider: string;
	readonly region: string;
	readonly model: string;
	readonly credentials?: Readonly<Record<string, string>>;
	readonly custom?: CustomProviderDefinition;
}

interface ResolvedTask {
	readonly module: ProviderModule;
	readonly provider: CatalogProvider;
	readonly region: CatalogRegion;
	/** Absent when an update took it out of the catalog after the task was made. */
	readonly model?: CatalogModel;
}

interface Resolved extends ResolvedTask {
	readonly model: CatalogModel;
}

/** A request for a model whose provider lists its voices, with the module that lists them. */
interface ListingVoices extends Resolved {
	readonly module: ProviderModule & Required<Pick<ProviderModule, 'listVoices'>>;
}

/** Where the outputs of a module come from: the answer of a create, or of a poll. */
type OutputSource = 'submit' | 'poll';

export class VideoProviderCommands {
	private readonly catalogValue: Catalog;
	private readonly modules: ReadonlyMap<string, ProviderModule>;
	private readonly options: VideoProviderCommandOptions;

	constructor(modules: readonly ProviderModule[] = PROVIDER_MODULES, options: VideoProviderCommandOptions = {}) {
		this.catalogValue = buildCatalog(modules);
		this.modules = new Map(modules.map((module, index) => [this.catalogValue.providers[index].id, module]));
		this.options = options;
	}

	catalog(): ProviderResponse<Catalog> {
		return { ok: true, value: this.catalogValue };
	}

	/** Writes the prompt for its model and checks the planned generation, answering the problems and the prompt as written (D74). */
	check(argument: unknown): Promise<ProviderResponse<CheckResult>> {
		return answer([], async () => {
			const payload = parseCheckRequest(argument);
			const resolved = this.resolve(payload);
			const request: CheckRequest = { ...payload, prompt: writePrompt(resolved, payload) };
			return this.runCheck(resolved, request, cachingInspector((this.options.inspector ?? createMediaInspector)()));
		});
	}

	/**
	 * Checks the request, sends it once, and answers the provider's task id or,
	 * for a provider that answers with the files, the outputs, each written to
	 * its target where the provider gave the file itself. A model that answers
	 * at once is sent nothing unless the request names a target for every
	 * output it may make.
	 */
	submit(argument: unknown, token: CancellationToken = CancellationToken.None): Promise<ProviderResponse<SubmitResult>> {
		const secrets = secretsOf(argument);
		let http: BoundHttp | undefined;
		return answer(secrets, async () => {
			const payload = parseSubmitRequest(argument);
			const resolved = this.resolve(payload);
			// What is sent is the prompt as the module writes it, as `check` answered it (D74).
			const request: SubmitRequest = { ...payload, prompt: writePrompt(resolved, payload) };
			const checked = await this.runCheck(resolved, request, cachingInspector((this.options.inspector ?? createMediaInspector)()));
			if (checked.problems.length) {
				throw rejected(checked.problems[0]);
			}
			// What is sent is what was checked: a value beyond a limit is fitted to it (D70).
			const params = resolveParams(resolved.model, request.mode, fitParams(resolved.model, request.params, checked.limits), countsOf(request.inputs));
			const answersAtOnce = resolved.model.answersAtOnce === true;
			if (answersAtOnce) {
				const named = request.targets?.length ?? 0;
				const needed = outputCount(params);
				if (named < needed) {
					throw rejected(needed === 1
						? `${resolved.model.label} may make 1 file, but the request names none to write it to. BaseHalf sent nothing.`
						: `${resolved.model.label} may make ${needed} files, but the request names ${named} to write them to. BaseHalf sent nothing.`);
				}
			}
			http = this.http(resolved.module, request, token, answersAtOnce);
			const answered = await resolved.module.submit({ ...request, params }, http);
			if (typeof answered === 'string') {
				return { remoteId: taskId(answered) };
			}
			if (!isRecord(answered) || !Array.isArray(answered.outputs)) {
				throw unknownOutcome('The provider accepted the request but gave no task id BaseHalf can read.');
			}
			return { outputs: await this.keepOutputs(answered.outputs, request.targets, resolved.model, http, secrets, 'submit') };
		}, () => http?.createAnswered === true, () => http?.secretValues);
	}

	/** Asks the provider about a task once; a success with files answered inline writes them to the task's targets. */
	poll(argument: unknown, token: CancellationToken = CancellationToken.None): Promise<ProviderResponse<PollState>> {
		const secrets = secretsOf(argument);
		let http: BoundHttp | undefined;
		return answer(secrets, async () => {
			const ref = parseTaskRef(argument);
			const resolved = this.resolveTask(ref);
			http = this.http(resolved.module, ref, token);
			return this.pollState(await resolved.module.poll(ref, http), ref, resolved.model, http, secrets);
		}, undefined, () => http?.secretValues);
	}

	/**
	 * Downloads one output to its target: an image or a sound from its
	 * address, a video from its address or, without one, from where the
	 * provider module finds it. Only a file of the model's kind is kept; the
	 * answer gives its size and the format its bytes start like.
	 */
	download(argument: unknown, token: CancellationToken = CancellationToken.None): Promise<ProviderResponse<DownloadResult>> {
		const secrets = secretsOf(argument);
		let http: BoundHttp | undefined;
		return answer(secrets, async () => {
			const request = parseDownloadRequest(argument);
			const kind = request.kind ?? 'video';
			const resolved = this.resolveTask({ ...request, kind });
			const modelKind = resolved.model?.kind ?? 'video';
			if (resolved.model && kind !== modelKind) {
				throw rejected(`${resolved.model.label} makes ${KIND_TEXT[modelKind].plural}; BaseHalf downloads only a file of that kind for it.`);
			}
			const address = kind === 'video' ? request.url ?? request.videoUrl : request.url;
			if (kind !== 'video' && address === undefined) {
				throw rejected(`BaseHalf downloads ${KIND_TEXT[kind].aNoun} only from the address the provider gave.`);
			}
			http = this.http(resolved.module, request, token);
			let location: OutputAddress | VideoLocation;
			if (address !== undefined) {
				location = { url: address };
			} else if (resolved.module.videoLocation) {
				location = await resolved.module.videoLocation(request, http);
			} else {
				throw unreadable(`BaseHalf needs the address the poll gave to download a video from ${resolved.provider.label}.`);
			}
			const file = await downloadFile(http, location, request.targetFsPath, kind, this.options.download);
			return { size: file.size, format: file.format };
		}, undefined, () => http?.secretValues);
	}

	/**
	 * Puts a file a generation received into its card's place: a hard link of
	 * the complete partial download to the card's name, which never replaces
	 * anything and leaves nothing partial there, and then the partial download
	 * goes ({@link placeFile}). Answers `{placed: true}`, or `exists` when a
	 * file already has the name.
	 */
	place(argument: unknown): Promise<ProviderResponse<PlaceResult>> {
		return answer([], async () => {
			const request = parsePlaceRequest(argument);
			return placeFile(request.from, request.to, this.options.files);
		});
	}

	cancel(argument: unknown, token: CancellationToken = CancellationToken.None): Promise<ProviderResponse<CancelResult>> {
		const secrets = secretsOf(argument);
		let http: BoundHttp | undefined;
		return answer(secrets, async () => {
			const ref = parseTaskRef(argument);
			const resolved = this.resolveTask(ref);
			http = this.http(resolved.module, ref, token);
			return { cancelled: (await resolved.module.cancel(ref, http)) === true };
		}, undefined, () => http?.secretValues);
	}

	/**
	 * Lists the voices of a speech model's provider and of the user's account
	 * (D78; providers, "Voices"): through the provider module's list calls,
	 * which are retried as a poll is, at most {@link MAX_LISTED_VOICES}, made
	 * safe to show and to send back, the account's own first
	 * ({@link keptVoices}). A model whose voice is not listed is refused, and
	 * nothing is sent.
	 */
	voices(argument: unknown, token: CancellationToken = CancellationToken.None): Promise<ProviderResponse<VoicesResult>> {
		const secrets = secretsOf(argument);
		let http: BoundHttp | undefined;
		return answer(secrets, async () => {
			const request = parseVoicesRequest(argument);
			const resolved = this.resolve(request);
			if (!this.listsVoices(resolved)) {
				throw rejected(`${resolved.provider.label} lists no voices of ${resolved.model.label}.`);
			}
			http = this.http(resolved.module, request, token);
			return keptVoices(await resolved.module.listVoices(request, http, MAX_LISTED_VOICES), http.endpoint);
		}, undefined, () => http?.secretValues);
	}

	/**
	 * Fetches the sample of a voice that `voices` listed, for the window to play
	 * (D78; providers, "Requests"): from an `https://` address, or an `http://`
	 * one on this computer, under the rules of a download, with the credentials
	 * only on the endpoint's own origin, and only bytes that start like a
	 * sound, at most 5 MiB. Answers the bytes and the format they start like.
	 */
	voicePreview(argument: unknown, token: CancellationToken = CancellationToken.None): Promise<ProviderResponse<VoicePreviewResult>> {
		const secrets = secretsOf(argument);
		let http: BoundHttp | undefined;
		return answer(secrets, async () => {
			const request = parseVoicePreviewRequest(argument);
			const resolved = this.resolve(request);
			if (!this.listsVoices(resolved)) {
				throw rejected(`${resolved.provider.label} lists no voices of ${resolved.model.label}, so it has no samples.`);
			}
			http = this.http(resolved.module, request, token);
			// The size of a sample is its own, not that of a generation's files.
			const sample = await fetchSample(http, request.sample, { timeoutMs: this.options.download?.timeoutMs });
			return { bytes: VSBuffer.wrap(sample.bytes), format: sample.format };
		}, undefined, () => http?.secretValues);
	}

	/**
	 * Whether the provider lists the voices of the model: its `voice` parameter
	 * is `listed` and its module can list them. A region that does not offer
	 * the model is refused, as `check` refuses it.
	 */
	private listsVoices(resolved: Resolved): resolved is ListingVoices {
		const { module, provider, region, model } = resolved;
		if (voiceParameterOf(model)?.listed !== true || !module.listVoices) {
			return false;
		}
		if (model.providerModels[region.id] === undefined) {
			throw rejected(`${provider.label} does not offer ${model.label} in ${region.label}.`);
		}
		return true;
	}

	/**
	 * The module, the provider's entry, the region, and the model of a request.
	 * A custom provider's are built from what the user entered, which the
	 * request carries (D108), for this call only.
	 */
	private resolve(request: ResolvableRequest): Resolved {
		const { model, ...found } = this.find(request);
		if (!model) {
			throw noModel(found.provider, request);
		}
		checkCredentials(found.provider, request);
		return { ...found, model };
	}

	/**
	 * The same for a task that the provider made: a video is followed also
	 * after an update took its model out of the catalog (generation cards,
	 * "Continuing after a reload or a restart"), since the module asks about it
	 * by its id. An image or a sound is not: a module that does not know the
	 * model reads the answer as a video's, and would find that it failed.
	 */
	private resolveTask(request: ResolvableRequest & { readonly kind?: ModelKind }): ResolvedTask {
		const found = this.find(request);
		if (!found.model && request.kind !== 'video') {
			throw noModel(found.provider, request);
		}
		checkCredentials(found.provider, request);
		return found;
	}

	private find(request: ResolvableRequest): ResolvedTask {
		const { module, provider } = request.custom ? this.customProvider(request.provider, request.custom) : { module: this.modules.get(request.provider), provider: this.catalogValue.providers.find(entry => entry.id === request.provider) };
		if (!module || !provider) {
			throw new ProviderFailure('unknownProvider', `BaseHalf has no provider "${request.provider}".`);
		}
		const region = provider.regions.find(entry => entry.id === request.region);
		if (!region) {
			throw rejected(`${provider.label} has no region "${request.region}". Choose its region again in Providers.`);
		}
		const model = provider.models.find(entry => entry.id === request.model);
		return { module, provider, region, ...(model ? { model } : {}) };
	}

	/**
	 * The module and the entry of a custom provider (D108), from what the
	 * request carries, which `parseCustomProviderDefinition` has read: refused
	 * when it names another provider than the request, or a built-in one.
	 */
	private customProvider(providerId: string, custom: CustomProviderDefinition): { readonly module: ProviderModule; readonly provider: CatalogProvider } {
		if (custom.id !== providerId || this.modules.has(custom.id)) {
			throw rejected(`The custom provider of the request is not ${providerId}. BaseHalf sent nothing.`);
		}
		const module = customProviderModule(custom);
		const provider = module.describe();
		try {
			validateProvider(provider, { custom: true });
		} catch (error) {
			throw rejected(`BaseHalf cannot call the custom provider ${custom.label}: ${error instanceof Error ? error.message : String(error)}`);
		}
		return { module, provider };
	}

	/**
	 * The HTTP of one command, which ends with the call's token; `answersAtOnce`:
	 * its create waits for the files (providers, "Requests").
	 */
	private http(module: ProviderModule, access: ProviderAccess, token: CancellationToken, answersAtOnce = false): BoundHttp {
		const credentials = access.credentials;
		return new BoundHttp(
			parseEndpoint(access.endpoint),
			() => module.headers(credentials),
			module.readError?.bind(module),
			boundToCall(resolveHttpOptions(this.options.http), token),
			answersAtOnce
		);
	}

	/** The checks of the declarations, then the module's own, with the id the request would be sent with and the prompt as written. */
	private async runCheck(resolved: Resolved, request: CheckRequest, inspector: MediaInspector): Promise<CheckResult> {
		const { model, region, provider } = resolved;
		const prompt = request.prompt;
		const mode = model.modes.find(entry => entry.id === request.mode);
		if (!mode) {
			return { problems: [`${model.label} has no ${request.mode} mode.`], prompt };
		}
		if (model.providerModels[region.id] === undefined) {
			return { problems: [`${provider.label} does not offer ${model.label} in ${region.label}.`], prompt };
		}
		if (mode.regions && !mode.regions.includes(region.id)) {
			const where = provider.regions.filter(candidate => mode.regions?.includes(candidate.id)).map(candidate => candidate.label).join(', ');
			return { problems: [`${model.label} offers ${mode.label} mode only in ${where}. Choose another mode, or another region in Providers.`], prompt };
		}
		const counts = countsOf(request.inputs);
		const problems = [
			...checkCounts(model, mode, counts),
			...checkPrompt(model, mode, request.prompt, counts),
		];
		const voice = voiceOutsideRegion(model, request.params, region.id);
		if (voice) {
			const where = provider.regions.filter(candidate => voice.regions?.includes(candidate.id)).map(candidate => candidate.label).join(', ');
			problems.push(`${model.label} offers the voice ${voice.label} only in ${where}. Choose another voice, or another region in Providers.`);
		}
		const parameterProblems = checkParams(model, mode, request.params, counts);
		if (parameterProblems.length) {
			return { problems: [...problems, ...parameterProblems], prompt };
		}
		problems.push(...checkLimits(mode, await measureItems(request.inputs, inspector)));
		let own = await resolved.module.check({ ...request, params: resolveParams(model, mode.id, request.params, counts) }, inspector);
		// A value beyond a range the inputs narrow is fitted to it, and the rules are checked with it (D70).
		const limits = keptLimits(model, own.limits);
		const fitted = fitParams(model, request.params, limits);
		if (fitted !== request.params) {
			own = await resolved.module.check({ ...request, params: resolveParams(model, mode.id, fitted, counts) }, inspector);
		}
		const all = [...problems, ...own.problems];
		const providerModel = typeof own.providerModel === 'string' && /^\S{1,256}$/.test(own.providerModel) ? { providerModel: own.providerModel } : {};
		return { problems: all, prompt, ...providerModel, ...(limits ? { limits } : {}) };
	}

	/** A module's state as the contract answers it: progress kept between 0 and 1, messages made plain, and outputs kept. */
	private async pollState(state: ModulePollState, ref: TaskRef, model: CatalogModel | undefined, http: BoundHttp, secrets: readonly string[]): Promise<PollState> {
		switch (state.state) {
			case 'pending':
			case 'running':
				return state.fraction !== undefined && Number.isFinite(state.fraction)
					? { state: state.state, fraction: Math.min(1, Math.max(0, state.fraction)) }
					: { state: state.state };
			case 'succeeded': {
				if (state.outputs !== undefined && !Array.isArray(state.outputs)) {
					throw unreadable('The provider answered files BaseHalf cannot read.');
				}
				const outputs = state.outputs !== undefined ? await this.keepOutputs(state.outputs, ref.targets, model, http, secrets, 'poll') : undefined;
				return { state: 'succeeded', ...(state.videoUrl ? { videoUrl: state.videoUrl } : {}), ...(outputs ? { outputs } : {}) };
			}
			case 'failed':
			case 'cancelled':
				return { state: state.state, message: plainMessage(state.message, [...secrets, ...http.secretValues]) || (state.state === 'failed' ? 'The provider reports that the task failed.' : 'The provider reports that the task was cancelled.') };
			default:
				throw unreadable('The provider module answered a state BaseHalf does not know.');
		}
	}

	/**
	 * The outputs of a module as the contract answers them (providers,
	 * "Requests"), in the provider's order. Outputs beyond the targets are
	 * dropped, and the log says how many; a file that needs a target when the
	 * request names none fails the command. Each other output is kept on its own
	 * ({@link keepOutput}).
	 */
	private async keepOutputs(answered: readonly unknown[], targets: readonly string[] | undefined, model: CatalogModel | undefined, http: BoundHttp, secrets: readonly string[], source: OutputSource): Promise<Output[]> {
		const read = answered.map(readOutputLocation);
		if (read.some(location => location === undefined)) {
			throw source === 'submit'
				? unknownOutcome('The provider accepted the request but answered files BaseHalf cannot read.')
				: unreadable('The provider answered files BaseHalf cannot read.');
		}
		let locations = read as OutputLocation[];
		if (targets && locations.length > targets.length) {
			http.options.log.info(`Dropped ${locations.length - targets.length} of ${locations.length} outputs: the request names ${targets.length} ${targets.length === 1 ? 'file' : 'files'} to write them to.`);
			locations = locations.slice(0, targets.length);
		}
		if (!targets && locations.some(needsTarget)) {
			throw source === 'submit'
				? unknownOutcome('The provider answered with the files themselves, but the request names no file to write them to. They may have been made and charged; check the provider\'s console.')
				: rejected('The provider answered with the files themselves, but the request names no file to write them to.');
		}
		const kind = model?.kind ?? 'video';
		const outputs: Output[] = [];
		for (const [index, location] of locations.entries()) {
			outputs.push(await this.keepOutput(location, targets?.[index], kind, http, secrets));
		}
		return outputs;
	}

	/**
	 * One output: a refusal stays a refusal with the provider's reason made
	 * plain; an address without headers stays an address; inline bytes, and an
	 * address with headers of its own, which never leave the extension, are
	 * written to the target under the checks of a download. An output that
	 * cannot be kept is answered as refused, with the reason.
	 */
	private async keepOutput(location: OutputLocation, target: string | undefined, kind: ModelKind, http: BoundHttp, secrets: readonly string[]): Promise<Output> {
		const plain = (message: string) => plainMessage(message, [...secrets, ...http.secretValues]) || KIND_TEXT[kind].refused;
		if (isRefusal(location)) {
			return { refused: plain(location.refused) };
		}
		if (isAddress(location) && !location.headers) {
			if (location.url.length > MAX_ADDRESS_LENGTH) {
				return { refused: plain(`The provider gave ${KIND_TEXT[kind].aNoun} address longer than BaseHalf takes.`) };
			}
			try {
				downloadAddress(location.url, kind);
			} catch (error) {
				return { refused: plain(error instanceof Error ? error.message : String(error)) };
			}
			return { url: location.url };
		}
		try {
			const file = await downloadFile(http, location, target!, kind, this.options.download);
			return { written: target!, size: file.size, format: file.format };
		} catch (error) {
			if (error instanceof ProviderFailure) {
				return { refused: plain(error.message) };
			}
			throw error;
		}
	}
}

/** Runs a command and answers its value, or its failure with a plain message. */
async function answer<T>(
	secrets: readonly string[],
	run: () => Promise<T>,
	createAnswered?: () => boolean,
	sentSecrets?: () => Iterable<string> | undefined
): Promise<ProviderResponse<T>> {
	try {
		return { ok: true, value: await run() };
	} catch (error) {
		const hidden = [...secrets, ...(sentSecrets?.() ?? [])];
		if (error instanceof ProviderFailure) {
			return {
				ok: false,
				error: {
					code: error.code,
					message: plainMessage(error.message, hidden) || 'The provider request failed.',
					...(error.status !== undefined ? { status: error.status } : {})
				}
			};
		}
		const detail = plainMessage(error instanceof Error ? error.message : String(error), hidden);
		if (createAnswered?.()) {
			// The provider accepted the request, so a task may exist.
			return { ok: false, error: { code: 'unknownOutcome', message: `The provider accepted the request, but BaseHalf could not read its answer: ${detail}` } };
		}
		return { ok: false, error: { code: 'rejected', message: `BaseHalf could not prepare the request: ${detail}` } };
	}
}

/** Every credential value in a payload, so no message can carry one. */
function secretsOf(argument: unknown): string[] {
	if (!isRecord(argument) || !isRecord(argument.credentials)) {
		return [];
	}
	return Object.values(argument.credentials).filter((value): value is string => typeof value === 'string');
}

/** A provider's task id, as a node's file can hold it. */
function taskId(value: unknown): string {
	if (typeof value !== 'string' || !value.trim() || value.length > 256 || /[\u0000- \u007F]/.test(value)) {
		throw unknownOutcome('The provider accepted the request but gave no task id BaseHalf can read.');
	}
	return value;
}

/** An output a module answered, when it has one of the shapes of {@link OutputLocation}; a file already written is not one. */
function readOutputLocation(value: unknown): OutputLocation | undefined {
	if (!isRecord(value)) {
		return undefined;
	}
	const shapes = ['url', 'bytes', 'refused'].filter(key => value[key] !== undefined);
	if (shapes.length !== 1 || value.written !== undefined) {
		return undefined;
	}
	if (typeof value.refused === 'string') {
		return { refused: value.refused };
	}
	if (value.bytes instanceof Uint8Array) {
		if (value.format !== undefined && (typeof value.format !== 'string' || !OUTPUT_FORMATS.has(value.format))) {
			return undefined;
		}
		return { bytes: value.bytes, ...(value.format !== undefined ? { format: value.format as OutputFormat } : {}) };
	}
	if (typeof value.url === 'string') {
		const headers = value.headers;
		if (headers !== undefined && !(isRecord(headers) && Object.values(headers).every(entry => typeof entry === 'string'))) {
			return undefined;
		}
		return { url: value.url, ...(headers !== undefined ? { headers: headers as Record<string, string> } : {}) };
	}
	return undefined;
}

function isRefusal(location: OutputLocation): location is RefusedOutput {
	return typeof (location as Partial<RefusedOutput>).refused === 'string';
}

function isAddress(location: OutputLocation): location is OutputAddress {
	return typeof (location as Partial<OutputAddress>).url === 'string';
}

/** Whether an output is written by the command: bytes, or an address with headers of its own. */
function needsTarget(location: OutputLocation): boolean {
	return isAddress(location) ? location.headers !== undefined : !isRefusal(location);
}

// --- payloads -----------------------------------------------------------------------------------

function cannotRead(what: string): ProviderFailure {
	return rejected(`BaseHalf received ${what} it cannot read.`);
}

function field(record: Record<string, unknown>, name: string, what: string, maxLength = 256): string {
	const value = record[name];
	if (typeof value !== 'string' || !value || value.length > maxLength) {
		throw cannotRead(what);
	}
	return value;
}

function parseParams(value: unknown): Params {
	if (!isRecord(value)) {
		throw cannotRead('settings');
	}
	const params: Record<string, ParamValue> = {};
	for (const [name, entry] of Object.entries(value)) {
		if (name.length > 64 || !(typeof entry === 'string' ? entry.length <= 64 * 1024 : typeof entry === 'boolean' || (typeof entry === 'number' && Number.isFinite(entry)))) {
			throw cannotRead('settings');
		}
		params[name] = entry as ParamValue;
	}
	return params;
}

function parseMedia(value: unknown): Media {
	if (isRecord(value) && typeof value.dataUrl === 'string' && value.dataUrl.startsWith('data:') && value.fsPath === undefined) {
		return { dataUrl: value.dataUrl };
	}
	if (isRecord(value) && typeof value.fsPath === 'string' && value.fsPath.length <= MAX_PATH_LENGTH && typeof value.mimeType === 'string' && /^[a-z]+\/[a-z0-9.+-]+$/i.test(value.mimeType) && value.dataUrl === undefined) {
		return { fsPath: value.fsPath, mimeType: value.mimeType };
	}
	throw cannotRead('an input');
}

function parseMediaList(value: unknown): Media[] {
	if (!Array.isArray(value) || value.length > 100) {
		throw cannotRead('inputs');
	}
	return value.map(parseMedia);
}

function parsePlannedMedia(value: Record<string, unknown>): PlannedMedia {
	return {
		...(value.startFrame !== undefined ? { startFrame: parseMedia(value.startFrame) } : {}),
		...(value.endFrame !== undefined ? { endFrame: parseMedia(value.endFrame) } : {}),
		images: parseMediaList(value.images),
		videos: parseMediaList(value.videos),
		audios: parseMediaList(value.audios),
		...(value.source !== undefined ? { source: parseMedia(value.source) } : {})
	};
}

/** The new files the outputs of a request are written to: absolute paths ending in `.part`, each named once. */
function parseTargets(value: unknown): readonly string[] | undefined {
	if (value === undefined) {
		return undefined;
	}
	if (!Array.isArray(value) || !value.length || value.length > MAX_OUTPUTS || new Set(value).size !== value.length
		|| !value.every(target => typeof target === 'string' && target.length <= MAX_PATH_LENGTH && isAbsolute(target) && target.endsWith('.part'))) {
		throw rejected(`BaseHalf writes the outputs of a request only to new .part files, 1 to ${MAX_OUTPUTS} of them, each named once.`);
	}
	return [...value];
}

function parseGeneration(value: unknown, what: string): Record<string, unknown> & { provider: string; region: string; model: string; mode: ModeId; params: Params; prompt: readonly PromptPart[] } {
	if (!isRecord(value)) {
		throw cannotRead(what);
	}
	const mode = value.mode;
	if (typeof mode !== 'string' || !MODE_IDS.has(mode)) {
		throw cannotRead(what);
	}
	return {
		...value,
		provider: field(value, 'provider', what, 64),
		region: field(value, 'region', what, 64),
		model: field(value, 'model', what, 64),
		mode: mode as ModeId,
		params: parseParams(value.params),
		prompt: parsePrompt(value.prompt, what)
	};
}

/**
 * The prompt in its parts (D74): text, and mentions of planned inputs by
 * their slot and, for references, their index. A prompt that mentions
 * nothing may come as one string.
 */
function parsePrompt(value: unknown, what: string): readonly PromptPart[] {
	if (typeof value === 'string') {
		if (value.length > MAX_PROMPT_CHARACTERS) {
			throw cannotRead(what);
		}
		return value ? [value] : [];
	}
	if (!Array.isArray(value) || value.length > MAX_PROMPT_PARTS) {
		throw cannotRead(what);
	}
	let characters = 0;
	return value.map((part): PromptPart => {
		if (typeof part === 'string') {
			characters += part.length;
			if (characters > MAX_PROMPT_CHARACTERS) {
				throw cannotRead(what);
			}
			return part;
		}
		if (!isRecord(part) || typeof part.input !== 'string' || !PROMPT_INPUT_SLOTS.has(part.input) || Object.keys(part).some(key => key !== 'input' && key !== 'index')
			|| (part.index !== undefined && (typeof part.index !== 'number' || !Number.isSafeInteger(part.index) || part.index < 0))) {
			throw cannotRead(what);
		}
		return part.index === undefined ? { input: part.input as PromptInputSlot } : { input: part.input as PromptInputSlot, index: part.index as number };
	});
}

/**
 * The prompt as the request's model reads it (D74; providers, "Names in the
 * prompt"): the module's own names for the inputs it mentions, or the shared
 * ones. A mention of an input the request does not send is refused.
 */
function writePrompt(resolved: Resolved, payload: CheckPayload | SubmitPayload): string {
	if (payload.prompt.some(part => typeof part !== 'string' && !isPlannedInput(part, payload.inputs))) {
		throw rejected('The prompt mentions an input that the request does not send.');
	}
	const written = resolved.module.writePrompt
		? resolved.module.writePrompt(payload.prompt, { model: payload.model, mode: payload.mode, params: payload.params, inputs: payload.inputs })
		: writeSharedPromptNames(payload.prompt);
	if (typeof written !== 'string' || written.length > MAX_PROMPT_CHARACTERS) {
		throw rejected('BaseHalf could not write the prompt for this model.');
	}
	return written;
}

export function parseCheckRequest(value: unknown): CheckPayload {
	const generation = parseGeneration(value, 'a check');
	if (!isRecord(generation.inputs)) {
		throw cannotRead('inputs');
	}
	const custom = parseCustom(generation.custom);
	return { provider: generation.provider, region: generation.region, model: generation.model, mode: generation.mode, params: generation.params, prompt: generation.prompt, inputs: parsePlannedMedia(generation.inputs), ...(custom ? { custom } : {}) };
}

/** What the user entered for a custom provider (D108), when a request carries it; one that breaks a rule is refused, and nothing is sent. */
function parseCustom(value: unknown): CustomProviderDefinition | undefined {
	if (value === undefined) {
		return undefined;
	}
	try {
		return parseCustomProviderDefinition(value);
	} catch (error) {
		throw rejected(error instanceof CustomProviderDefinitionError ? `${error.message} BaseHalf sent nothing.` : 'BaseHalf cannot read the custom provider of the request, and sent nothing.');
	}
}

function parseAccess(value: Record<string, unknown>, what: string): ProviderAccess {
	if (!isRecord(value.credentials) || Object.values(value.credentials).some(entry => typeof entry !== 'string')) {
		throw cannotRead(what);
	}
	const custom = parseCustom(value.custom);
	return {
		provider: field(value, 'provider', what, 64),
		region: field(value, 'region', what, 64),
		endpoint: field(value, 'endpoint', what, 2048),
		credentials: { ...value.credentials as Record<string, string> },
		...(custom ? { custom } : {})
	};
}

export function parseSubmitRequest(value: unknown): SubmitPayload {
	const generation = parseGeneration(value, 'a request');
	if (!isRecord(generation.inputs) || !Array.isArray(generation.inputs.images)) {
		throw cannotRead('inputs');
	}
	const targets = parseTargets(generation.targets);
	return {
		...parseAccess(generation, 'a request'),
		model: generation.model,
		mode: generation.mode,
		params: generation.params,
		prompt: generation.prompt,
		inputs: parsePlannedMedia(generation.inputs),
		...(targets ? { targets } : {})
	};
}

function noModel(provider: CatalogProvider, request: ResolvableRequest): ProviderFailure {
	return rejected(`${provider.label} has no model "${request.model}".`);
}

/** Refuses a request whose credentials are not all there, or cannot be sent. */
function checkCredentials(provider: CatalogProvider, request: ResolvableRequest): void {
	if (!request.credentials) {
		return;
	}
	for (const credential of provider.credentials) {
		const value = request.credentials[credential.id];
		if (typeof value !== 'string' || !value) {
			throw new ProviderFailure('auth', `${provider.label} needs its ${credential.label}. Set it in Providers.`);
		}
		if (!/^[\x21-\x7E]{1,16384}$/.test(value)) {
			throw new ProviderFailure('auth', `The ${credential.label} of ${provider.label} has characters that cannot be sent. Set it again in Providers.`);
		}
	}
}

/**
 * A task of a provider. `withoutTask`: the request names an output by its
 * address, so it needs no task id; a provider that answered at once gave none.
 */
export function parseTaskRef(value: unknown, withoutTask = false): TaskRef {
	if (!isRecord(value)) {
		throw cannotRead('a task');
	}
	const remoteId = value.remoteId;
	const noTask = withoutTask && (remoteId === undefined || remoteId === '');
	if (!noTask && (typeof remoteId !== 'string' || !remoteId.trim() || remoteId.length > 256 || /[\u0000- \u007F]/.test(remoteId))) {
		throw rejected('The task id is not one a provider gave.');
	}
	const kind = parseKind(value.kind, 'a task');
	const targets = parseTargets(value.targets);
	return {
		...parseAccess(value, 'a task'),
		model: field(value, 'model', 'a task', 64),
		remoteId: noTask ? '' : remoteId as string,
		...(kind !== undefined ? { kind } : {}),
		...(targets ? { targets } : {})
	};
}

/** The kind that a request names, or undefined when it names none. */
function parseKind(value: unknown, what: string): ModelKind | undefined {
	if (value !== undefined && (typeof value !== 'string' || !MODEL_KINDS.has(value))) {
		throw cannotRead(what);
	}
	return value as ModelKind | undefined;
}

/** An address of a download, or undefined when there is none. */
function parseAddress(value: unknown): string | undefined {
	if (value === undefined || value === '') {
		return undefined;
	}
	if (typeof value !== 'string' || value.length > MAX_ADDRESS_LENGTH) {
		throw cannotRead('a download');
	}
	return value;
}

export function parsePlaceRequest(value: unknown): PlaceRequest {
	if (!isRecord(value) || typeof value.from !== 'string' || typeof value.to !== 'string' || value.from.length > MAX_PATH_LENGTH || value.to.length > MAX_PATH_LENGTH) {
		throw cannotRead('a file to put in place');
	}
	checkPlace(value.from, value.to);
	return { from: value.from, to: value.to };
}

export function parseDownloadRequest(value: unknown): DownloadRequest {
	if (!isRecord(value)) {
		throw cannotRead('a download');
	}
	const url = parseAddress(value.url);
	const videoUrl = parseAddress(value.videoUrl);
	parseKind(value.kind, 'a download');
	if (typeof value.targetFsPath !== 'string' || value.targetFsPath.length > MAX_PATH_LENGTH) {
		throw cannotRead('a download');
	}
	const ref = parseTaskRef(value, url !== undefined || videoUrl !== undefined);
	return {
		...ref,
		targetFsPath: value.targetFsPath,
		...(videoUrl !== undefined ? { videoUrl } : {}),
		...(url !== undefined ? { url } : {})
	};
}

/** A request for the voices of a speech model: the access and the model. */
export function parseVoicesRequest(value: unknown): VoicesRequest {
	if (!isRecord(value)) {
		throw cannotRead('a request for voices');
	}
	return { ...parseAccess(value, 'a request for voices'), model: field(value, 'model', 'a request for voices', 64) };
}

/**
 * A request for the sample of a listed voice: the access, the model, and the
 * sample's address, which is `https://`, or `http://` on this computer only
 * for an endpoint on this computer (`isSampleAddress`).
 */
export function parseVoicePreviewRequest(value: unknown): VoicePreviewRequest {
	if (!isRecord(value)) {
		throw cannotRead('a request for a sample');
	}
	const access = parseAccess(value, 'a request for a sample');
	const sample = field(value, 'sample', 'a request for a sample', MAX_SAMPLE_ADDRESS_LENGTH);
	// An endpoint that is no address is refused where the request is sent; here it is on no computer.
	const url = addressOrUndefined(sample);
	if (!url || !isSampleAddress(url, addressOrUndefined(access.endpoint))) {
		throw rejected('BaseHalf fetches a sample only from an https:// address, or from an http:// address on this computer for an endpoint on this computer.');
	}
	return { ...access, model: field(value, 'model', 'a request for a sample', 64), sample };
}

function addressOrUndefined(value: string): URL | undefined {
	try {
		return new URL(value);
	} catch {
		return undefined;
	}
}
