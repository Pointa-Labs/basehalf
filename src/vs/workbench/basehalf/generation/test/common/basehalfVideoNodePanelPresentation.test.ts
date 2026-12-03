/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'assert';
import { isMacintosh } from '../../../../../base/common/platform.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import {
	BaseHalfVideoCatalogState,
	findBaseHalfVideoRegion,
	IBaseHalfVideoCatalogProvider,
	IBaseHalfVideoGenerationChoice
} from '../../common/basehalfVideoCatalog.js';
import {
	BaseHalfVideoPanelControl,
	baseHalfVideoPanelInputFileName,
	baseHalfVideoPanelMentionQuery,
	baseHalfVideoPanelPlaceholder,
	createBaseHalfVideoPanelPresentation,
	IBaseHalfVideoPanelInputItem,
	IBaseHalfVideoPanelPresentation,
	IBaseHalfVideoPanelState,
	swapBaseHalfVideoUpstreamEntries
} from '../../common/basehalfVideoNodePanelPresentation.js';
import { TEST_AUDIO_CATALOG, TEST_GENERATION_CATALOG, TEST_VIDEO_CATALOG } from './basehalfVideoCatalogFixture.js';
import { parseBaseHalfVideoCatalog } from '../../common/basehalfVideoCatalogParsing.js';
import { IBaseHalfVideoInputSource } from '../../common/basehalfGenerationInputs.js';

suite('BaseHalfVideoNodePanelPresentation', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const ready: BaseHalfVideoCatalogState = { kind: 'ready', catalog: TEST_VIDEO_CATALOG };
	const frames: IBaseHalfVideoGenerationChoice = { provider: 'acme', model: 'acme-motion-2', mode: 'frames', params: { resolution: '720p', duration: 5, sound: true } };

	/** Three images, a video, a text note, and a PDF, connected in that order (acceptance criterion 3). */
	const sources: IBaseHalfVideoInputSource[] = [
		{ path: 'frames/a.png', kind: 'image', available: true },
		{ path: 'frames/b.png', kind: 'image', available: true },
		{ path: 'frames/c.png', kind: 'image', available: true },
		{ path: 'clips/move.mp4', kind: 'video', available: true },
		{ path: 'notes/scene.md', kind: 'text', available: true },
		{ path: 'docs/brief.pdf', kind: 'other', available: true }
	];

	interface IPresentOptions extends Partial<Omit<IBaseHalfVideoPanelState, 'setup' | 'info'>> {
		readonly generation?: IBaseHalfVideoGenerationChoice;
		readonly noModel?: true;
		readonly regions?: Readonly<Record<string, string>>;
		readonly notSetUp?: readonly string[];
	}

	function present(options: IPresentOptions = {}): IBaseHalfVideoPanelPresentation {
		const generation = options.noModel ? undefined : options.generation ?? frames;
		return createBaseHalfVideoPanelPresentation({
			info: { prompt: 'A slow push in.', ...generation },
			kind: options.kind ?? 'video',
			inputs: options.inputs ?? sources,
			texts: options.texts ?? new Map([['notes/scene.md', 'The sea at dusk.']]),
			catalog: options.catalog ?? ready,
			setup: (provider: IBaseHalfVideoCatalogProvider) => ({
				region: findBaseHalfVideoRegion(provider, options.regions?.[provider.id]),
				setUp: !(options.notSetUp ?? ['borealis']).includes(provider.id)
			}),
			...(options.check ? { check: options.check } : {}),
			...(options.voices ? { voices: options.voices } : {}),
			generating: options.generating ?? false,
			prompt: options.prompt ?? 'A slow push in.'
		});
	}

	function describe(item: IBaseHalfVideoPanelInputItem): string {
		return `${item.fileName}:${item.use}${item.reason ? ` (${item.reason})` : ''}`;
	}

	function controls(list: readonly BaseHalfVideoPanelControl[]): string[] {
		return list.map(control => {
			switch (control.kind) {
				case 'buttons':
				case 'list':
				case 'ratio':
					return `${control.label} ${control.kind}: ${control.choices.map(choice => `${choice.label}${choice.shape ? `(${choice.shape.width}x${choice.shape.height})` : ''}${choice.selected ? '*' : ''}`).join(' ')}`;
				case 'slider':
					return `${control.label} slider ${control.min}-${control.max} by ${control.step} at ${control.value} (${control.valueLabel})${control.auto ? ` +${control.auto.label}${control.auto.selected ? '*' : ''}` : ''}`;
				case 'number':
					return `${control.label} number '${control.text}' placeholder '${control.placeholder}'${control.optional ? ' optional' : ''}${control.unit ? ` in ${control.unit}` : ''}`;
				case 'switch':
					return `${control.label} switch ${control.on ? 'on' : 'off'}`;
				case 'fixed':
					return `${control.label} fixed: ${control.text}`;
				case 'text':
					return `${control.label} text '${control.text}' max ${control.maxLength}${control.optional ? ' optional' : ''}`;
			}
		});
	}

	test('without a model, an image card shows its inputs as references, and a video card as frames', () => {
		const images: BaseHalfVideoCatalogState = { kind: 'ready', catalog: TEST_GENERATION_CATALOG };
		const row = (presentation: IBaseHalfVideoPanelPresentation) => ({
			mode: presentation.inputRow?.mode,
			slots: presentation.inputRow?.slots.map(slot => `${slot.title}=${slot.item ? slot.item.path : 'empty'}`),
			items: presentation.inputRow?.items.map(describe),
			hint: presentation.inputRow?.emptyHint
		});
		assert.deepStrictEqual({
			image: row(present({ kind: 'image', catalog: images, noModel: true })),
			newImage: row(present({ kind: 'image', catalog: images, noModel: true, inputs: [] })),
			video: row(present({ noModel: true })).slots
		}, {
			image: {
				mode: 'reference',
				slots: [],
				items: [
					'a.png:reference',
					'b.png:reference',
					'c.png:reference',
					'move.mp4:unused (Not used: This model takes no videos.)',
					'scene:text',
					'brief.pdf:unused (Not used: this kind of file cannot be sent to an image model.)'
				],
				hint: undefined
			},
			newImage: { mode: 'reference', slots: [], items: [], hint: 'Add images as references' },
			video: ['Start=frames/a.png', 'End=frames/b.png']
		});
	});

	test('an input that the model takes only from a web address says so, in no mode, and stops Generate', () => {
		const declared = JSON.parse(JSON.stringify({ schema: 1, providers: TEST_VIDEO_CATALOG.providers }));
		declared.providers[0].models.find((model: { id: string }) => model.id === 'acme-still').addressOnly = ['videos', 'texts'];
		const catalog = parseBaseHalfVideoCatalog(declared).catalog;
		const presentation = present({ catalog: { kind: 'ready', catalog }, generation: { provider: 'acme', model: 'acme-still' }, inputs: [{ path: 'clips/move.mp4', kind: 'video', available: true }] });
		const reason = 'Acme Still takes videos only from a web address.';
		assert.deepStrictEqual({
			parsed: catalog.providers[0].models.map(model => model.addressOnly),
			items: presentation.inputRow?.items.map(describe),
			blocker: presentation.blocker
		}, {
			parsed: [undefined, ['videos'], undefined, undefined],
			items: [`move.mp4:unused (Not used: ${reason})`],
			blocker: { kind: 'unusableInput', path: 'clips/move.mp4', name: 'move.mp4', reason }
		});
	});

	test('frames take the start and end slots from the first two images and dim the rest with their reasons', () => {
		const presentation = present();
		const row = presentation.inputRow!;
		assert.deepStrictEqual({
			slots: row.slots.map(slot => `${slot.title}=${slot.item ? slot.item.path : 'empty'}`),
			swapped: row.swappedUpstream,
			items: row.items.map(describe),
			startTooltip: row.slots[0].item?.tooltip,
			blocker: presentation.blocker
		}, {
			slots: ['Start=frames/a.png', 'End=frames/b.png'],
			swapped: ['frames/b.png', 'frames/a.png', 'frames/c.png', 'clips/move.mp4', 'notes/scene.md', 'docs/brief.pdf'],
			items: [
				'c.png:unused (Not used: Acme Motion 2 takes up to 2 images in Frames.)',
				'move.mp4:unused (Not used: Acme Motion 2 takes no videos in Frames.)',
				'scene:text',
				'brief.pdf:unused (Not used: this kind of file cannot be sent to a video model.)'
			],
			startTooltip: 'Start frame\nframes/a.png',
			// No mode uses a PDF: the card keeps its own mode, and the PDF stops Generate (D67).
			blocker: { kind: 'unusableInput', path: 'docs/brief.pdf', name: 'brief.pdf', reason: 'An image, video, or audio card cannot use brief.pdf.' }
		});
	});

	test('the mode that is used follows the inputs, and a mode that cannot use them all is dimmed and cannot be chosen (D67)', () => {
		const modes = (presentation: IBaseHalfVideoPanelPresentation) => presentation.settingsView?.modes?.map(mode => `${mode.label}${mode.selected ? '*' : ''}${mode.disabled ? ` (${mode.disabled})` : ''}`);
		const secondVideo: IBaseHalfVideoInputSource = { path: 'clips/second.mp4', kind: 'video', available: true };
		const withVideo = present({ inputs: [sources[0], sources[3]] });
		const imagesOnly = present({ inputs: sources.slice(0, 2) });
		const threeImagesVideoAndNote = present({ inputs: sources.slice(0, 5) });
		const twoVideos = present({ inputs: [sources[3], secondVideo] });
		assert.deepStrictEqual({
			withVideo: { mode: withVideo.mode?.id, modes: modes(withVideo), items: withVideo.inputRow?.items.map(describe), blocker: withVideo.blocker?.kind },
			imagesOnly: { mode: imagesOnly.mode?.id, modes: modes(imagesOnly) },
			criterion9: { mode: threeImagesVideoAndNote.mode?.id, items: threeImagesVideoAndNote.inputRow?.items.map(describe), blocker: threeImagesVideoAndNote.blocker?.kind },
			twoVideos: { mode: twoVideos.mode?.id, modes: modes(twoVideos), reason: twoVideos.reason?.text }
		}, {
			withVideo: {
				mode: 'reference',
				modes: ['Frames (Frames cannot use move.mp4.)', 'References*'],
				items: ['a.png:reference', 'move.mp4:reference'],
				blocker: undefined
			},
			imagesOnly: { mode: 'frames', modes: ['Frames*', 'References'] },
			criterion9: {
				mode: 'reference',
				items: ['a.png:reference', 'b.png:reference', 'c.png:reference', 'move.mp4:reference', 'scene:text'],
				blocker: undefined
			},
			twoVideos: {
				mode: 'frames',
				modes: ['Frames* (Frames cannot use move.mp4.)', 'References (References cannot use second.mp4.)'],
				// The panel fixes it: Generate says why, and no line does (D70).
				reason: undefined
			}
		});
	});

	test('references take the three images and the video, in order, each by its file\'s name', () => {
		const presentation = present({ generation: { ...frames, mode: 'reference' } });
		assert.deepStrictEqual({
			mode: presentation.mode?.id,
			slots: presentation.inputRow?.slots.length,
			items: presentation.inputRow?.items.map(describe)
		}, {
			mode: 'reference',
			slots: 0,
			items: ['a.png:reference', 'b.png:reference', 'c.png:reference', 'move.mp4:reference', 'scene:text', 'brief.pdf:unused (Not used: this kind of file cannot be sent to a video model.)']
		});
	});

	test('says why each input is not used, by the slots of the mode', () => {
		const reasons = (presentation: IBaseHalfVideoPanelPresentation) => [...presentation.inputRow?.slots.flatMap(slot => slot.item ? [slot.item] : []) ?? [], ...presentation.inputRow?.items ?? []]
			.filter(item => !item.used)
			.map(item => `${item.path}: ${item.reason}`);
		const audio = (path: string): IBaseHalfVideoInputSource => ({ path, kind: 'audio', available: true });
		assert.deepStrictEqual({
			startFrameOnly: reasons(present({ generation: { provider: 'acme', model: 'acme-still' }, inputs: sources.slice(0, 2) })),
			textOnly: reasons(present({ generation: { provider: 'borealis', model: 'borealis-one' }, inputs: sources.slice(0, 1) })),
			missing: reasons(present({ inputs: [{ path: 'gone.png', kind: 'image', available: false }] })),
			tooMany: reasons(present({
				generation: { ...frames, mode: 'reference' },
				inputs: [...sources.slice(0, 3), { path: 'd.png', kind: 'image', available: true }, { path: 'e.png', kind: 'image', available: true }, audio('a.mp3'), audio('b.mp3')]
			}))
		}, {
			startFrameOnly: ['frames/b.png: Not used: Acme Still takes one image in Frames.'],
			textOnly: ['frames/a.png: Not used: Borealis One takes no images in Frames.'],
			missing: ['gone.png: Not used: the file is missing.'],
			tooMany: ['e.png: Not used: Acme Motion 2 takes up to 4 images in References.', 'b.mp3: Not used: Acme Motion 2 takes one audio file in References.']
		});
	});

	test('a mode that takes no media and has no inputs shows no input row, and an empty row says what the plus is for', () => {
		const clip = { provider: 'acme', model: 'acme-clip' };
		assert.deepStrictEqual({
			textOnly: present({ generation: { provider: 'borealis', model: 'borealis-one' }, inputs: [] }).inputRow,
			references: present({ generation: { ...frames, mode: 'reference' }, inputs: [] }).inputRow?.emptyHint,
			extend: present({ generation: { ...clip, mode: 'extend' }, inputs: [] }).inputRow?.emptyHint,
			edit: present({ generation: { ...clip, mode: 'edit' }, inputs: [] }).inputRow?.emptyHint,
			noModelSlots: present({ noModel: true, inputs: [] }).inputRow?.slots.map(slot => `${slot.title}: ${slot.addLabel}`)
		}, {
			textOnly: undefined,
			references: 'Add images, videos, or audio as references',
			extend: 'Add the video to continue',
			edit: 'Add the video to change, and images as references',
			noModelSlots: ['Start: Add a Start Frame', 'End: Add an End Frame']
		});
	});

	test('draws the settings from the model\'s declarations for the mode, advanced ones apart, and sums them up', () => {
		const motion = present({ inputs: [] }).settingsView!;
		const references = present({ generation: { ...frames, mode: 'reference', params: { ratio: '9:16', duration: -1, sound: false, seed: 42 } }, inputs: [] }).settingsView!;
		const still = present({ generation: { provider: 'acme', model: 'acme-still' }, inputs: [] }).settingsView!;
		const borealis = present({ generation: { provider: 'borealis', model: 'borealis-one', params: { strength: 0.3, caption: 'Night' } }, inputs: [] }).settingsView!;
		assert.deepStrictEqual({
			motion: { summary: motion.summary, modes: motion.modes?.map(mode => `${mode.label}${mode.selected ? '*' : ''}`), controls: controls(motion.controls), advanced: controls(motion.advanced) },
			references: { summary: references.summary, controls: controls(references.controls), advanced: controls(references.advanced) },
			still: { summary: still.summary, modes: still.modes, controls: controls(still.controls) },
			borealis: { summary: borealis.summary, controls: controls(borealis.controls) }
		}, {
			motion: {
				summary: 'Frames · 720p · 5s · Sound',
				modes: ['Frames*', 'References'],
				controls: [
					'Resolution buttons: 480p 720p* 1080p',
					'Duration slider 4-12 by 1 at 5 (5s) +Auto',
					'Sound switch on'
				],
				advanced: ['Seed number \'\' placeholder \'Not set\' optional', 'Negative Prompt text \'\' max 500 optional']
			},
			references: {
				summary: 'References · 720p · 9:16 · Auto · Sound off',
				controls: [
					'Resolution buttons: 480p 720p* 1080p',
					'Ratio ratio: 16:9(16x9) 4:3(4x3) 1:1(1x1) 3:4(3x4) 9:16(9x16)* 21:9(21x9)',
					'Duration slider 4-12 by 1 at 5 (Auto) +Auto*',
					'Sound switch off'
				],
				advanced: ['Seed number \'42\' placeholder \'Not set\' optional', 'Negative Prompt text \'\' max 500 optional']
			},
			still: { summary: 'Frames · 1080P · 5s', modes: undefined, controls: ['Resolution buttons: 720P 1080P*', 'Duration buttons: 5s* 10s'] },
			borealis: {
				summary: 'Frames · Strength 0.3 · Night',
				controls: ['Style list: None* Film Anime Clay Ink Pixel Neon Paper', 'Strength slider 0-1 by 0.1 at 0.3 (0.3)', 'Caption text \'Night\' max 80']
			}
		});
	});

	test('a range check answers ends the slider there, dims a button beyond it, says why under it, and sums up the end; the card keeps its value (D70)', () => {
		const reason = 'The connected video lasts 5.0 seconds, and Acme Motion 2 makes at most 12 seconds with it.';
		const narrowed = (generation: IBaseHalfVideoGenerationChoice, limits: NonNullable<IPresentOptions['check']>['limits']) => present({ generation, inputs: [], check: { problems: [], limits, prompt: '' } });
		const beyond = narrowed({ ...frames, params: { ...frames.params, duration: 12 } }, { duration: { max: 7, reason } });
		const auto = narrowed({ ...frames, mode: 'reference', params: { duration: -1 } }, { duration: { max: 7, reason } });
		const still = narrowed({ provider: 'acme', model: 'acme-still', params: { duration: 10 } }, { duration: { max: 8, reason: 'Short.' } });
		const between = narrowed({ provider: 'borealis', model: 'borealis-one', params: { strength: 0.1 } }, { strength: { min: 0.25, max: 0.75, reason: 'Middle.' } });
		// Not asked yet: the region does not offer the model, so the declared range shows.
		const notAsked = present({ generation: { provider: 'acme', model: 'acme-still', params: { duration: 10 } }, regions: { acme: 'west' }, inputs: [], check: { problems: [], limits: { duration: { max: 8, reason: 'Short.' } }, prompt: '' } });
		const view = (presentation: IBaseHalfVideoPanelPresentation) => {
			const settings = presentation.settingsView!;
			const all = [...settings.controls, ...settings.advanced];
			return {
				summary: settings.summary,
				controls: controls(all.filter(control => control.name === 'duration' || control.name === 'strength')),
				notes: all.flatMap(control => control.limit ? [`${control.label}: ${control.limit}`] : []),
				dimmed: all.flatMap(control => control.kind === 'buttons' ? control.choices.flatMap(choice => choice.disabled ? [`${choice.label} (${choice.disabled})`] : []) : [])
			};
		};
		assert.deepStrictEqual({
			beyond: { ...view(beyond), generate: beyond.generate.enabled, params: beyond.params },
			auto: view(auto),
			still: view(still),
			between: view(between),
			notAsked: view(notAsked)
		}, {
			beyond: {
				summary: 'Frames · 720p · 7s · Sound',
				controls: ['Duration slider 4-7 by 1 at 7 (7s) +Auto'],
				notes: [`Duration: Up to 7s. ${reason}`],
				dimmed: [],
				generate: true,
				params: { resolution: '720p', duration: 12, sound: true }
			},
			// Auto is never narrowed; its slider waits at a value inside the range.
			auto: { summary: 'References · 720p · 16:9 · Auto · Sound', controls: ['Duration slider 4-7 by 1 at 5 (Auto) +Auto*'], notes: [`Duration: Up to 7s. ${reason}`], dimmed: [] },
			still: { summary: 'Frames · 1080P · 5s', controls: ['Duration buttons: 5s* 10s'], notes: ['Duration: Up to 5s. Short.'], dimmed: ['10s (Short.)'] },
			between: { summary: 'Frames · Strength 0.3', controls: ['Strength slider 0.3-0.7 by 0.1 at 0.3 (0.3)'], notes: ['Strength: 0.3 to 0.7. Middle.'], dimmed: [] },
			notAsked: { summary: 'Frames · 1080P · 10s', controls: ['Duration buttons: 5s 10s*'], notes: [], dimmed: [] }
		});
	});

	test('the model menu lists the catalog\'s models by provider, says which provider is not set up, and dims a model its region does not offer', () => {
		const menu = (presentation: IBaseHalfVideoPanelPresentation) => ({
			message: presentation.modelMenu.message,
			groups: presentation.modelMenu.groups.map(group => ({
				label: group.label,
				detail: group.detail,
				items: group.items.map(item => `${item.label}${item.checked ? '*' : ''}${item.unavailable ? ` (${item.unavailable})` : ''}`)
			})),
			end: presentation.modelMenu.settingsLabel
		});
		assert.deepStrictEqual({
			east: menu(present()),
			west: menu(present({ regions: { acme: 'west' } })).groups[0],
			legacy: menu(present({ generation: { provider: 'acme', model: 'acme-legacy' } })).groups[0].items,
			loading: menu(present({ catalog: { kind: 'loading' } })),
			failed: menu(present({ catalog: { kind: 'failed', message: 'The provider service did not answer.' } })).message
		}, {
			east: {
				message: undefined,
				groups: [
					{ label: 'Acme Video', detail: 'East · Acme Cloud', items: ['Acme Motion 2*', 'Acme Still', 'Acme Clip'] },
					{ label: 'Borealis Media', detail: 'Not set up', items: ['Borealis One'] }
				],
				end: 'Providers…'
			},
			west: { label: 'Acme Video', detail: 'West · Acme Global', items: ['Acme Motion 2*', 'Acme Still (Not offered in West · Acme Global)', 'Acme Clip'] },
			legacy: ['Acme Motion 2', 'Acme Still', 'Acme Clip', 'Acme Legacy*'],
			loading: { message: 'Loading the models…', groups: [], end: 'Providers…' },
			failed: 'BaseHalf could not load the models: The provider service did not answer.'
		});
	});

	test('the model menu lists the providers that are set up first, and each model with its abilities', () => {
		const menu = (presentation: IBaseHalfVideoPanelPresentation) => presentation.modelMenu.groups.map(group => `${group.label}: ${group.items.map(item => `${item.label} (${item.detail})`).join(', ')}`);
		assert.deepStrictEqual({
			acmeSetUp: menu(present()),
			borealisSetUp: menu(present({ notSetUp: ['acme'] })),
			neither: menu(present({ notSetUp: ['acme', 'borealis'] })).map(line => line.slice(0, line.indexOf(':')))
		}, {
			acmeSetUp: [
				'Acme Video: Acme Motion 2 (Frames · References · 4–12s · 1080p · Sound), Acme Still (Frames · 5–10s · 1080P), Acme Clip (Extend · Edit · 720p)',
				'Borealis Media: Borealis One (Frames)'
			],
			borealisSetUp: [
				'Borealis Media: Borealis One (Frames)',
				'Acme Video: Acme Motion 2 (Frames · References · 4–12s · 1080p · Sound), Acme Still (Frames · 5–10s · 1080P), Acme Clip (Extend · Edit · 720p)'
			],
			neither: ['Acme Video', 'Borealis Media']
		});
	});

	test('the reason Generate cannot run shows as a line only when it is fixed outside the panel, with the action that fixes it', () => {
		const declared = JSON.parse(JSON.stringify({ schema: 1, providers: TEST_VIDEO_CATALOG.providers }));
		const motion = declared.providers[0].models.find((model: { id: string }) => model.id === 'acme-motion-2');
		motion.modes = motion.modes.map((mode: { id: string }) => mode.id === 'reference' ? { ...mode, regions: ['west'] } : mode);
		const westOnly: BaseHalfVideoCatalogState = { kind: 'ready', catalog: parseBaseHalfVideoCatalog(declared).catalog };
		const states = {
			generating: present({ generating: true }),
			loading: present({ catalog: { kind: 'loading' } }),
			failed: present({ catalog: { kind: 'failed', message: 'The provider service did not answer.' } }),
			noModel: present({ noModel: true }),
			unknownModel: present({ generation: { provider: 'acme', model: 'acme-motion-9' } }),
			notSetUp: present({ generation: { provider: 'borealis', model: 'borealis-one' } }),
			region: present({ generation: { provider: 'acme', model: 'acme-still' }, regions: { acme: 'west' } }),
			modeRegion: present({ catalog: westOnly, generation: { ...frames, mode: 'reference' } }),
			check: present({ inputs: sources.slice(0, 2), check: { problems: ['frames/a.png is 160 × 90 px; each side must be between 300 and 6000 px.'], prompt: '' } }),
			unusableInput: present(),
			nothingToSend: present({ prompt: '  ', inputs: [] }),
			ready: present({ inputs: sources.slice(0, 2) })
		};
		assert.deepStrictEqual(Object.fromEntries(Object.entries(states).map(([name, presentation]) => [name, presentation.reason
			? `${presentation.reason.text}${presentation.reason.action ? ` [${presentation.reason.action.label} → ${presentation.reason.action.provider}]` : ''}`
			: null])), {
			generating: null,
			loading: null,
			failed: 'BaseHalf could not load the models: The provider service did not answer.',
			noModel: null,
			// What the panel fixes shows on Generate alone; a line is for what is fixed outside it (D70).
			unknownModel: null,
			notSetUp: 'Borealis Media is not set up. Set it up in Providers. [Set Up → borealis]',
			region: 'Acme Still is not offered in West · Acme Global. Choose another model, or another region in Providers. [Providers… → acme]',
			modeRegion: 'Acme Motion 2 offers References mode only in West · Acme Global. Choose another mode, or another region in Providers. [Providers… → acme]',
			check: null,
			unusableInput: null,
			nothingToSend: null,
			ready: null
		});
	});

	test('a number field in seconds says so', () => {
		const edit = present({ generation: { provider: 'acme', model: 'acme-clip', mode: 'edit', params: { start: 2.5 } }, inputs: [] }).settingsView!;
		assert.deepStrictEqual(controls(edit.advanced), ['Start number \'2.5\' placeholder \'Not set\' optional in seconds']);
	});

	test('the Generate button names the first blocker, and the model button is outlined for the model and its provider', () => {
		const states = {
			generating: present({ generating: true }),
			loading: present({ catalog: { kind: 'loading' } }),
			noModel: present({ noModel: true }),
			unknownModel: present({ generation: { provider: 'acme', model: 'acme-motion-9' } }),
			notSetUp: present({ generation: { provider: 'borealis', model: 'borealis-one' } }),
			region: present({ generation: { provider: 'acme', model: 'acme-still' }, regions: { acme: 'west' } }),
			unusableInput: present(),
			check: present({ inputs: sources.slice(0, 2), check: { problems: ['The prompt is longer than 2,000 characters.'], prompt: '' } }),
			nothingToSend: present({ prompt: '  ', inputs: [] }),
			ready: present({ inputs: sources.slice(0, 2) })
		};
		const key = isMacintosh ? '⌘Enter' : 'Ctrl+Enter';
		const onEast = 'Acme Motion 2 on Acme Video, East · Acme Cloud';
		assert.deepStrictEqual(Object.fromEntries(Object.entries(states).map(([name, presentation]) => [name, {
			blocker: presentation.blocker?.kind,
			generate: `${presentation.generate.kind} ${presentation.generate.enabled ? 'enabled' : 'disabled'}: ${presentation.generate.label}`,
			model: { label: presentation.model.label, outlined: presentation.model.outlined, title: presentation.model.title }
		}])), {
			generating: { blocker: 'generating', generate: 'stop enabled: Stop Generating', model: { label: 'Acme Motion 2', outlined: false, title: onEast } },
			loading: { blocker: 'catalogLoading', generate: 'generate disabled: The models are still loading.', model: { label: 'Loading Models…', outlined: false, title: 'Loading Models…' } },
			noModel: { blocker: 'noModel', generate: 'generate disabled: Choose a model to generate.', model: { label: 'Choose Model', outlined: true, title: 'Choose a model to generate.' } },
			unknownModel: {
				blocker: 'unknownModel',
				generate: 'generate disabled: acme-motion-9 is not a model BaseHalf offers. Choose another model.',
				model: { label: 'acme-motion-9', outlined: true, title: 'acme-motion-9 is not a model BaseHalf offers. Choose another model.' }
			},
			notSetUp: {
				blocker: 'notSetUp',
				generate: 'generate disabled: Borealis Media is not set up. Set it up in Providers.',
				model: { label: 'Borealis One', outlined: true, title: 'Borealis Media is not set up. Set it up in Providers.' }
			},
			region: {
				blocker: 'region',
				generate: 'generate disabled: Acme Still is not offered in West · Acme Global. Choose another model, or another region in Providers.',
				model: { label: 'Acme Still', outlined: true, title: 'Acme Still is not offered in West · Acme Global. Choose another model, or another region in Providers.' }
			},
			unusableInput: {
				blocker: 'unusableInput',
				generate: 'generate disabled: brief.pdf cannot be sent: An image, video, or audio card cannot use brief.pdf.',
				model: { label: 'Acme Motion 2', outlined: false, title: onEast }
			},
			check: { blocker: 'check', generate: 'generate disabled: The prompt is longer than 2,000 characters.', model: { label: 'Acme Motion 2', outlined: false, title: onEast } },
			nothingToSend: { blocker: 'nothingToSend', generate: 'generate disabled: Write a prompt or connect an input to generate.', model: { label: 'Acme Motion 2', outlined: false, title: onEast } },
			ready: { blocker: undefined, generate: 'generate enabled: Generate', model: { label: 'Acme Motion 2', outlined: false, title: onEast } }
		});
		// Only a draft has this panel (D67): Generate always generates the card itself.
		assert.strictEqual(states.ready.generate.title, `Generate (${key})`);
	});

	test('an image card offers the image models, says why a video model cannot generate there, and dims an input that is a draft', () => {
		const images: BaseHalfVideoCatalogState = { kind: 'ready', catalog: TEST_GENERATION_CATALOG };
		const image = (options: IPresentOptions) => present({ kind: 'image', catalog: images, notSetUp: [], ...options });
		const menu = image({ generation: { provider: 'corvid', model: 'corvid-paint' } }).modelMenu;
		const videoModel = image({ generation: { provider: 'acme', model: 'acme-motion-2' } });
		const draftInput = image({
			generation: { provider: 'corvid', model: 'corvid-paint' },
			inputs: [{ path: 'shots/hero.png', kind: 'image', available: false, draft: true }, { path: 'refs/b.png', kind: 'image', available: true }]
		});
		assert.deepStrictEqual({
			menu: menu.groups.map(group => `${group.label}: ${group.items.map(item => `${item.label} (${item.detail})`).join(', ')}`),
			end: menu.settingsLabel,
			videoModel: [videoModel.blocker?.kind, videoModel.generate.label, videoModel.model.outlined, videoModel.reason?.text],
			draftInput: [draftInput.inputRow?.items.map(item => `${item.fileName}: ${item.reason ?? item.use}`), draftInput.generate.label, draftInput.reason?.text],
			noImages: present({ kind: 'image' }).modelMenu.message
		}, {
			menu: ['Corvid Studio: Corvid Paint (4K · Up to 4 images · 4 references), Corvid Print (2K · Up to 2 images · 4 references)'],
			end: 'Providers…',
			videoModel: ['otherKind', 'Acme Motion 2 makes videos. Choose an image model.', true, undefined],
			draftInput: [
				['hero.png: Not used: it has no file yet.', 'b.png: reference'],
				'hero.png has no file yet. Generate it first, or remove its connection.',
				undefined
			],
			noImages: 'BaseHalf offers no image models.'
		});
	});

	test('asks check about what would be sent, without the inputs that the panel adds with their files', () => {
		const presentation = present({ check: { problems: [], prompt: '' } });
		const notOffered = present({ generation: { provider: 'acme', model: 'acme-still' }, regions: { acme: 'west' }, check: { problems: [], prompt: '' } });
		const mentions = present({ prompt: '@[frames/a.png] turns to @[frames/b.png] by @[notes/scene.md].', check: { problems: [], prompt: '' } });
		assert.deepStrictEqual({
			request: presentation.checkRequest,
			notOffered: notOffered.checkRequest,
			// The check is asked also before the provider is set up.
			notSetUp: present({ generation: { provider: 'borealis', model: 'borealis-one' } }).checkRequest?.region
		}, {
			request: {
				provider: 'acme',
				region: 'east',
				model: 'acme-motion-2',
				mode: 'frames',
				params: { resolution: '720p', duration: 5, sound: true },
				prompt: ['A slow push in.\n\nscene:\nThe sea at dusk.']
			},
			notOffered: undefined,
			notSetUp: 'main'
		});
		// Each mention is its input's place in the request, which the provider module names (D74).
		assert.deepStrictEqual(mentions.checkRequest?.prompt, [{ input: 'startFrame' }, ' turns to ', { input: 'endFrame' }, ' by "scene".\n\nscene:\nThe sea at dusk.']);
	});

	test('a mention of a file that is not connected keeps Generate from running, and the panel shows no line for it (D74)', () => {
		const presentation = present({ inputs: sources.slice(0, 2), prompt: '@[frames/a.png] meets @[shots/hero.png].' });
		assert.deepStrictEqual([presentation.blocker, presentation.generate.enabled, presentation.generate.label, presentation.reason], [
			{ kind: 'unconnectedMention', path: 'shots/hero.png' },
			false,
			'The prompt mentions hero.png, which is not connected.',
			undefined
		]);
	});

	test('opens the @ menu after a space or a character, never inside an e-mail address', () => {
		assert.deepStrictEqual({
			start: baseHalfVideoPanelMentionQuery('@', 1),
			afterSpace: baseHalfVideoPanelMentionQuery('a cat @Ima', 10),
			afterChinese: baseHalfVideoPanelMentionQuery('让@图片', 4),
			email: baseHalfVideoPanelMentionQuery('mail me@home', 12),
			afterSpaceTyped: baseHalfVideoPanelMentionQuery('@image 1', 8)
		}, {
			start: { start: 0, query: '' },
			afterSpace: { start: 6, query: 'Ima' },
			afterChinese: { start: 1, query: '图片' },
			email: undefined,
			afterSpaceTyped: undefined
		});
	});

	test('swaps two upstream entries and nothing else, and names inputs as the canvas does', () => {
		assert.deepStrictEqual({
			swapped: swapBaseHalfVideoUpstreamEntries(['a.png', 'note.md', 'b.png'], 0, 2),
			unchanged: swapBaseHalfVideoUpstreamEntries(['a.png'], 0, 3),
			names: ['notes/Scene.md', 'shots/Shot 1.mp4', 'frames/a.png', 'docs/brief.pdf'].map(baseHalfVideoPanelInputFileName)
		}, {
			swapped: ['b.png', 'note.md', 'a.png'],
			unchanged: ['a.png'],
			names: ['Scene', 'Shot 1.mp4', 'a.png', 'brief.pdf']
		});
	});

	test('a value the start frame sets shows as set by it and is not asked for, and a mode the region does not offer is dimmed', () => {
		const declared = JSON.parse(JSON.stringify({ schema: 1, providers: TEST_VIDEO_CATALOG.providers }));
		const motion = declared.providers[0].models.find((model: { id: string }) => model.id === 'acme-motion-2');
		motion.parameters = motion.parameters.map((parameter: { name: string }) => parameter.name === 'ratio' ? { ...parameter, modes: undefined, setByStartFrame: true } : parameter);
		motion.modes = motion.modes.map((mode: { id: string }) => mode.id === 'reference' ? { ...mode, regions: ['west'] } : mode);
		const catalog: BaseHalfVideoCatalogState = { kind: 'ready', catalog: parseBaseHalfVideoCatalog(declared).catalog };
		const generation = { ...frames, params: { ...frames.params, ratio: '9:16' } };
		const read = (presentation: IBaseHalfVideoPanelPresentation) => ({
			ratio: controls(presentation.settingsView!.controls).find(line => line.startsWith('Ratio')),
			summary: presentation.settingsView!.summary,
			asked: presentation.checkRequest?.params,
			modes: presentation.settingsView!.modes!.map(mode => `${mode.label}${mode.unavailable ? ` (${mode.unavailable})` : ''}`)
		});
		assert.deepStrictEqual({ withFrame: read(present({ catalog, generation })), withoutFrame: read(present({ catalog, generation, inputs: [] })) }, {
			withFrame: {
				ratio: 'Ratio fixed: Set by the start frame',
				summary: 'Frames · 720p · 5s · Sound',
				asked: { resolution: '720p', duration: 5, sound: true },
				modes: ['Frames', 'References (Not offered in East · Acme Cloud)']
			},
			withoutFrame: {
				ratio: 'Ratio ratio: 16:9(16x9) 4:3(4x3) 1:1(1x1) 3:4(3x4) 9:16(9x16)* 21:9(21x9)',
				summary: 'Frames · 720p · 9:16 · 5s · Sound',
				asked: { resolution: '720p', ratio: '9:16', duration: 5, sound: true },
				modes: ['Frames', 'References (Not offered in East · Acme Cloud)']
			}
		});
	});

	// --- Audio cards (D78) ----------------------------------------------------------------------

	const audio: BaseHalfVideoCatalogState = { kind: 'ready', catalog: TEST_AUDIO_CATALOG };
	const speech: IBaseHalfVideoGenerationChoice = { provider: 'dunlin', model: 'dunlin-voice', mode: 'reference', params: { voice: 'vx-ember', speed: 1 } };
	const song: IBaseHalfVideoGenerationChoice = { provider: 'dunlin', model: 'dunlin-song', mode: 'lyrics', params: { count: 2 } };
	const foley: IBaseHalfVideoGenerationChoice = { provider: 'dunlin', model: 'dunlin-foley' };
	/** A song, a picture, a clip, and a note, connected in that order. */
	const audioSources: IBaseHalfVideoInputSource[] = [
		{ path: 'refs/theme.mp3', kind: 'audio', available: true },
		{ path: 'refs/cover.png', kind: 'image', available: true },
		{ path: 'refs/clip.mp4', kind: 'video', available: true },
		{ path: 'notes/lyrics.md', kind: 'text', available: true }
	];

	test('without a model, an audio card shows its sounds and images as references and describes the sound (D78)', () => {
		const presentation = present({ kind: 'audio', catalog: audio, noModel: true, inputs: audioSources });
		const empty = present({ kind: 'audio', catalog: audio, noModel: true, inputs: [] });
		assert.deepStrictEqual({
			mode: presentation.inputRow?.mode,
			slots: presentation.inputRow?.slots.length,
			items: presentation.inputRow?.items.map(describe),
			hint: empty.inputRow?.emptyHint,
			placeholder: presentation.placeholder,
			voice: presentation.voice,
			menu: present({ kind: 'audio', catalog: { kind: 'ready', catalog: TEST_VIDEO_CATALOG }, noModel: true }).modelMenu.message
		}, {
			mode: 'reference',
			slots: 0,
			items: ['theme.mp3:reference', 'cover.png:reference', 'clip.mp4:unused (Not used: This model takes no videos in this mode.)', 'lyrics:text'],
			hint: 'Add images or audio as references',
			placeholder: 'Describe the sound. Type @ to mention an input.',
			voice: undefined,
			menu: 'BaseHalf offers no audio models.'
		});
	});

	test('a speech model has the voice button with its voice\'s name, and its settings and their summary leave the voice out (D78)', () => {
		const presentation = present({ kind: 'audio', catalog: audio, generation: speech, inputs: [], notSetUp: [] });
		assert.deepStrictEqual({
			voice: presentation.voice && { value: presentation.voice.value, label: presentation.voice.label, title: presentation.voice.title, parameter: presentation.voice.parameter.name },
			controls: controls(presentation.settingsView!.controls),
			summary: presentation.settingsView!.summary,
			placeholder: presentation.placeholder,
			// A model that makes music or sound effects speaks in no voice.
			others: [present({ kind: 'audio', catalog: audio, generation: song, inputs: [] }).voice, present({ kind: 'audio', catalog: audio, generation: foley, inputs: [] }).voice]
		}, {
			voice: { value: 'vx-ember', label: 'Ember', title: 'Voice', parameter: 'voice' },
			controls: ['Speed slider 0.5-2 by 0.05 at 1 (1)'],
			summary: 'From Text · Speed 1',
			placeholder: 'Write what the voice says. Type @ to mention an input.',
			others: [undefined, undefined]
		});
	});

	test('a voice of the account that the catalog does not declare stays the card\'s: its button names it as the provider\'s list does, and it is what check is asked with (D78)', () => {
		const own = { ...speech, params: { voice: 'own-narrator', speed: 1 } };
		const list = { voices: [{ id: 'own-narrator', label: 'My Narrator', own: true }] };
		const listed = present({ kind: 'audio', catalog: audio, generation: own, inputs: [], notSetUp: [], voices: (provider, region) => provider === 'dunlin' && region === 'main' ? list : undefined });
		const unlisted = present({ kind: 'audio', catalog: audio, generation: own, inputs: [], notSetUp: [] });
		assert.deepStrictEqual({
			button: [listed.voice?.value, listed.voice?.label, unlisted.voice?.label],
			params: listed.params,
			asked: listed.checkRequest?.params,
			summary: listed.settingsView?.summary
		}, {
			button: ['own-narrator', 'My Narrator', 'own-narrator'],
			params: { voice: 'own-narrator', speed: 1 },
			asked: { voice: 'own-narrator', speed: 1 },
			summary: 'From Text · Speed 1'
		});
	});

	test('check is asked with the prompt as a generation sends it: a note of a prompt that is spoken or sung is its text alone (D78)', () => {
		const notes: IBaseHalfVideoInputSource[] = [
			{ path: 'notes/intro.md', kind: 'text', available: true },
			{ path: 'notes/outro.md', kind: 'text', available: true }
		];
		const texts = new Map([['notes/intro.md', 'Welcome to the coast.'], ['notes/outro.md', 'Thank you for listening.']]);
		const asked = (generation: IBaseHalfVideoGenerationChoice) => present({ kind: 'audio', catalog: audio, generation, inputs: notes, texts, prompt: '@[notes/intro.md]', notSetUp: [] }).checkRequest?.prompt;
		assert.deepStrictEqual({
			spoken: asked(speech),
			sung: asked(song),
			// Music from a description is not sung: its notes are named, as in an image's or a video's prompt.
			described: asked({ ...song, mode: 'reference' })
		}, {
			spoken: ['Welcome to the coast.\n\nThank you for listening.'],
			sung: ['Welcome to the coast.\n\nThank you for listening.'],
			described: ['"intro"\n\nintro:\nWelcome to the coast.\n\noutro:\nThank you for listening.']
		});
	});

	test('the prompt\'s placeholder says what the prompt is: what the voice says, the music, the lyrics in Lyrics mode, or the sound (D78)', () => {
		const placeholder = (generation: IBaseHalfVideoGenerationChoice) => present({ kind: 'audio', catalog: audio, generation, inputs: [] }).placeholder;
		assert.deepStrictEqual({
			speech: placeholder(speech),
			music: placeholder({ ...song, mode: 'reference' }),
			lyrics: placeholder(song),
			sound: placeholder(foley),
			unknownModel: placeholder({ provider: 'dunlin', model: 'dunlin-retired' }),
			image: baseHalfVideoPanelPlaceholder('image'),
			video: baseHalfVideoPanelPlaceholder('video')
		}, {
			speech: 'Write what the voice says. Type @ to mention an input.',
			music: 'Describe the music. Type @ to mention an input.',
			lyrics: 'Write the lyrics. Type @ to mention an input.',
			sound: 'Describe the sound. Type @ to mention an input.',
			unknownModel: 'Describe the sound. Type @ to mention an input.',
			image: 'Describe the image. Type @ to mention an input.',
			video: 'Describe the video. Type @ to mention an input.'
		});
	});

	test('the model menu of an audio card lists the audio models alone, each with what it makes first on its second line (D78)', () => {
		const menu = (notSetUp: readonly string[]) => present({ kind: 'audio', catalog: audio, generation: speech, inputs: [], notSetUp }).modelMenu.groups
			.map(group => ({ provider: group.label, detail: group.detail, models: group.items.map(item => `${item.label}: ${item.detail}`) }));
		const models = [
			'Dunlin Voice: Speech · Up to 10,000 characters',
			'Dunlin Song: Music · From a Description · From Lyrics · Up to 3 songs · 1 reference image · 1 reference sound',
			'Dunlin Foley: Sound Effects · Up to 22s'
		];
		assert.deepStrictEqual({ setUp: menu([]), notSetUp: menu(['dunlin']) }, {
			// The providers of images and videos have no audio models: they are not listed.
			setUp: [{ provider: 'Dunlin Sound', detail: undefined, models }],
			notSetUp: [{ provider: 'Dunlin Sound', detail: 'Not set up', models }]
		});
	});
});
