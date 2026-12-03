# Kling

Status: Active (2026-10-19; image models, 2026-10-22; names in the prompt, 2026-10-24; Kling 4.0, and every image model on the new API, 2026-12-03)
Decisions: [D59](../../decisions.md#d59--video-providers-are-built-in-integrations-with-each-models-exact-settings-users-bring-their-own-keys-new-2026-10-19),
[D64](../../decisions.md#d64--basehalf-generates-images-with-the-same-cards-panel-and-providers-new-2026-10-22),
[D74](../../decisions.md#d74--a-prompt-mentions-its-inputs-files-and-each-provider-module-names-them-as-its-model-reads-them-new-2026-10-24)
Parent: [Providers and the model catalog](../providers.md)

This specification owns the Kling module of the provider service
(`src/vs/platform/basehalfProviders/node/kling.ts`): the
catalog entry it declares, the requests it sends, and how it reads Kling's
answers, for its video models and, in [Image models](#image-models), its
image models. What is the same for every provider (the commands, checks from
the declarations, retries, the download, plain messages) is owned by the
parent specification and is not repeated here.

## Sources

Kling's API documentation, international `https://kling.ai/document-api/`
and China `https://klingai.com/document-api/`, which have the same pages
under the same paths and agree except for their language. The pages below
were read on 2026-10-18 and 2026-10-19, and those of Kling 4.0, `updates/api`,
the capability maps (video of 2026-10-20, image of 2026-11-09), and the error
codes on 2026-12-03.

| Page (path) | What this specification takes from it |
| --- | --- |
| `api/get-started/authentication` | the base URL of each region; the API key in `Authorization: Bearer` |
| `guides/get-started/quick-start` | the console of each region |
| `updates/api` | 2026-06-17: the new API takes API keys only; 2026-07-15: Kling 3.0, 3.0 Omni, 2.6, and 2.5 Turbo were added to the new API, and the legacy API stays; 2026-04-23: 4K; 2025-09-29: results are deleted after 30 days; 2026-10-28: Kling 4.0, and 2026-11-04: 4.0 Flash; 2026-11-17: Image 4.0; 2026-11-25: Image 3.0, 3.0 Omni, and O1 were added to the new API |
| `guides/capability-map/video` | per model: durations, first and last frames, sound |
| `api/video/4-0/text-to-video`, `.../image-to-video`, `.../video-omni` | Kling 4.0 |
| `api/video/4-0-flash/text-to-video`, `.../image-to-video`, `.../video-omni` | Kling 4.0 Flash |
| `api/usage-guide/kling-4-0` | which call serves which task; who may call 4.0 |
| `api/video/3-0-turbo/text-to-video`, `.../image-to-video` | Kling 3.0 Turbo |
| `api/video/3-0-omni/text-to-video`, `.../image-to-video` | Kling 3.0 (paths `/text-to-video/kling-3.0`, `/image-to-video/kling-3.0`) |
| `api/video/3-0-omni/video-omni` | Kling 3.0 Omni |
| `api/video/o1/video-omni` | Kling O1 |
| `api/video/2-6/text-to-video`, `.../image-to-video` | Kling 2.6 |
| `api/video/2-5-turbo/text-to-video`, `.../image-to-video` | Kling 2.5 Turbo |
| the query sections of every model page (identical) | `GET /tasks`, the task states, `outputs` |
| `api/video/multi-elements` | base64 is sent without a `data:` prefix |
| `api/get-started/concurrency-rules` | concurrency per account, model, and resource package; code 1303 |
| `api/get-started/error-codes` | the codes and their statuses |

## Regions and credentials

| Region | Label | Base URL | Console |
| --- | --- | --- | --- |
| `cn` (default) | China | `https://api-beijing.klingai.com` | `https://klingai.com/dev/api-key` |
| `intl` | International | `https://api-singapore.klingai.com` | `https://kling.ai/dev/api-key` |

- One credential, `apiKey` (**API Key**), sent as `Authorization: Bearer
  <key>`. It is made in the console of the region.
- Every request uses the **new API**, where the model is part of the
  path (`/text-to-video/kling-3.0`). It serves every model below in
  both regions and takes API keys only. Kling O1 is not named in the update
  of 2026-07-15, but its page gives its path on the new API,
  `/omni-video/kling-o1`. The legacy video API (`/v1/videos/...`, the model in
  `model_name`, the state `succeed`, the result in
  `data.task_result.videos`) is not used.
- The image models use the new API too, since the update of 2026-11-25; the
  legacy image calls (`/v1/images/...`) are not used
  ([Image models](#image-models)).
- Kling 4.0 and 4.0 Flash answer an account that has a Flagship resource pack
  or a cash balance (usage guide); any other is refused with Kling's message.

## Models

One catalog model per Kling model id. Kling uses the same id for text to
video and image to video, and the same id in both regions.

| Catalog id | Label | Sent as (`cn`, `intl`) | Modes | Created at |
| --- | --- | --- | --- | --- |
| `kling-4.0` | Kling 4.0 | `kling-4.0` | Frames, References | Frames at `/text-to-video/…`, `/image-to-video/…`; References at `/omni-video/…` |
| `kling-4.0-flash` | Kling 4.0 Flash | `kling-4.0-flash` | Frames (start frame only), References | as 4.0 |
| `kling-3.0-turbo` | Kling 3.0 Turbo | `kling-3.0-turbo` | Frames (start frame only) | `/text-to-video/…`, `/image-to-video/…` |
| `kling-3.0` | Kling 3.0 | `kling-3.0` | Frames | `/text-to-video/…`, `/image-to-video/…` |
| `kling-3.0-omni` | Kling 3.0 Omni | `kling-3.0-omni` | Frames, References | `/omni-video/…` |
| `kling-o1` | Kling O1 | `kling-o1` | Frames, References | `/omni-video/…` |
| `kling-2.6` | Kling 2.6 | `kling-2.6` | Frames | `/text-to-video/…`, `/image-to-video/…` |
| `kling-2.5-turbo` | Kling 2.5 Turbo | `kling-2.5-turbo` | Frames | `/text-to-video/…`, `/image-to-video/…` |

No model is deprecated. Kling's usage guide sends a task of frames alone to
`/image-to-video/kling-4.0`, and the omni call "classifies" what the prompt
asks for, so Frames uses the split calls and References the omni call. The
prompt of Kling 4.0 and 4.0 Flash is always required: every page marks it so.
On the others, the prompt is required
when no image is sent (`withoutMedia`): Kling requires the prompt of text to
video, and its image pages list the prompt item among the contents without
requiring it. The prompt is at most 3,072 characters on 3.0 Turbo, 3.0, and
3.0 Omni, and 2,500 on O1, 2.6, and 2.5 Turbo. On 4.0 and 4.0 Flash it is at
most 26,000 English characters or 11,000 others, and a mix in proportion
(`E / 26000 + N / 11000 ≤ 1`): the catalog declares 26,000, and `check` adds
the rest. ASCII characters count as English.

## Modes and inputs

| Mode | Models | Start frame | End frame | Reference images | Videos, audio, source |
| --- | --- | --- | --- | --- | --- |
| Frames (`frames`) | all | optional | optional; none on 4.0 Flash and 3.0 Turbo | none | none |
| References (`reference`) | 4.0, 4.0 Flash, 3.0 Omni, O1 | none | none | 1 to 10 on 4.0 and 4.0 Flash, 1 to 7 on 3.0 Omni and O1 | none |

- Frames without an image is text to video. An end frame needs a start
  frame (Kling does not make a video from a last frame only).
- Limits of both modes, from every image section: each side at least 300 px
  (`imageMinSide: 300`), width to height between 1:2.5 and 2.5:1
  (`imageAspect: [0.4, 2.5]`), at most 50 MB (`imageMaxBytes: 52428800`), and
  30 MB on 4.0 and 4.0 Flash (`31457280`).
- Kling takes JPEG and PNG images only (`imageFormats: ["png", "jpeg"]`); the
  window draws any other image to PNG before it sends it.
- 7 reference images on 3.0 Omni and O1: without a reference video and
  without elements, the reference images may number 7.
- **Reference videos are not offered.** The models with References read
  videos, but Kling takes a video only from a web address, and has no upload
  endpoint. They declare `addressOnly: ["videos"]`
  ([providers, Model](../providers.md#model)).

## Parameters

None is advanced and none is optional; every value is sent, except the ratio
with a start frame.

| Name | Label | Kind | Values | Default | Models | Sent as |
| --- | --- | --- | --- | --- | --- | --- |
| `resolution` | Resolution | choice | `720p`, `1080p`; also `4k` (4K) on 4.0, 3.0, and 3.0 Omni; `720p` alone on 4.0 Flash | `720p`; `1080p` on 4.0 | all | `settings.resolution` |
| `ratio` | Ratio (ratio shapes) | choice | `16:9`, `9:16`, `1:1`; also `4:3`, `3:4`, `21:9` on 4.0 and 4.0 Flash | `16:9` | all, both modes | `settings.aspect_ratio`; set by the start frame (`setByStartFrame`), so it is sent only without one |
| `duration` | Duration | integer, seconds | 3–30 step 1 (4.0); 3–20 step 1 (4.0 Flash); 3–15 step 1 (3.0 Turbo, 3.0, 3.0 Omni); 3–10 step 1 (O1); 5 or 10, step 5 (2.6, 2.5 Turbo) | 5 | all | `settings.duration`, a number |
| `sound` | Sound | boolean | | `false` (off, Kling's default) | 3.0, 3.0 Omni, 2.6 | `settings.audio`: `native` or `off` |

The defaults are Kling's own, except the duration of 4.0 and 4.0 Flash, for
which Kling takes a length from the prompt, or 10 seconds without one: 5
seconds, as on the other models, is always sent.

- A video made from a start frame takes the frame's shape; the ratio's
  tooltip says so. Kling's image-to-video endpoints have no aspect ratio, and
  the omni endpoint requires one only when no first frame is sent.
- Kling 4.0, 4.0 Flash, and 3.0 Turbo have no sound setting and always make
  sound.
  O1 and 2.5 Turbo make no sound (O1's `audio` value `original` keeps the
  sound of a reference video, which is not offered).

### Rules between parameters

`check` reports these after the checks of the declarations, in this order:

| Model | Rule | Source |
| --- | --- | --- |
| 4.0, 4.0 Flash | the prompt, English characters and others counted apart | the 4.0 pages |
| 3.0 Turbo | with a start frame, the prompt is at most 2,500 characters | 3.0 Turbo image to video |
| O1 | in Frames mode, the duration is 5 or 10 seconds | O1 page (a first frame without references); capability map (text and images) |
| 2.6 | sound only at 1080p | 2.6 text and image to video |
| 2.6 | start and end frames only at 1080p | 2.6 image to video; capability map |
| 2.6 | start and end frames only without sound | capability map ("1080P silent videos") |
| 2.5 Turbo | start and end frames only at 1080p | 2.5 Turbo image to video; capability map |

`check` then reports a request whose JSON with its images in base64 would be
larger than the 128 MiB BaseHalf sends.

## Requests

All requests carry `Authorization: Bearer <key>` and
`Content-Type: application/json`. Nothing is sent in `options`: no callback
URL, custom task id, or watermark. An image is its file's bytes as plain
base64, without a `data:` prefix, in the `url` field.

**Frames without a start frame, on every model but 3.0 Omni and O1:**
`POST /text-to-video/<model>` with

```json
{ "prompt": "<prompt>", "settings": { "resolution": "720p", "aspect_ratio": "16:9", "duration": 5, "audio": "off" } }
```

**Frames with a start frame, on the same models:**
`POST /image-to-video/<model>` with

```json
{
	"contents": [
		{ "type": "prompt", "text": "<prompt>" },
		{ "type": "first_frame", "url": "<base64>" },
		{ "type": "last_frame", "url": "<base64>" }
	],
	"settings": { "resolution": "1080p", "duration": 10, "audio": "off" }
}
```

**References, and both modes on 3.0 Omni and O1:** `POST /omni-video/<model>` with

```json
{
	"contents": [
		{ "type": "prompt", "text": "<prompt>" },
		{ "type": "refer_image", "url": "<base64>", "id": "image_1" }
	],
	"settings": { "resolution": "720p", "aspect_ratio": "16:9", "duration": 5, "audio": "off" }
}
```

- `audio` is sent only by models with the Sound setting.
- The prompt item is sent only when the prompt has text other than spaces.
- Frames on the omni endpoint send `first_frame` and `last_frame` items;
  References send one `refer_image` item per image, in order.
- **Names in the prompt** ([providers](../providers.md#names-in-the-prompt)).
  Every image item of the omni endpoint, and every frame of Kling 4.0, has an
  `id`, `image_1` onward in the order of `contents`, the frames included, and
  a mention is written `@` and that id: "Specify an image, an Element, a
  video in the format of @xxx, such as @image_1"; the `id` is the "input
  index ID, used to specify in prompt", unique in the task. The pages advise
  against a name that is a part of another, so ten images are `image_01` to
  `image_10`. The frames of 4.0 Flash and of the other video models have no
  `id` and no name in the documentation, so the shared names are written.
- The answer is `{code: 0, message, request_id, data: {id, status, …}}`; the
  task id is `data.id`, a string. A 2xx answer with another code is read as
  in [Errors](#errors): a code that says the request was refused made no task;
  a 5xxx code, a code the documentation does not list, or a missing id leave
  the outcome unknown.

### Asking about a task

`GET /tasks?task_ids=<id>`. The task is the entry of `data` whose `id` is the
task id, or the only entry. An answer without it means Kling does not know
the task (`notFound`).

| Kling `status` | Answer |
| --- | --- |
| `submitted` | `pending` |
| `processing` | `running` (Kling reports no progress) |
| `succeeded` | `succeeded` with the `url` of the first output of type `video` (not its `watermark_url`); without one, the answer cannot be read |
| `failed` | `failed` with the task's `message` |
| any other | the answer cannot be read |

- The video's address is on Kling's CDN; the download sends it no
  credentials. Kling deletes results after 30 days; BaseHalf downloads at
  once.
- Where the video is (`videoLocation`), when a download has no address: the
  task is asked about again.
- **Cancel**: Kling has no cancellation. `cancel` sends nothing and answers
  false.

### Errors

Kling answers an error as `{code, message, request_id}`. The module reads the
code; its message is Kling's message with a sentence of what to do and the
code.

| Codes (status) | Meaning | Answer |
| --- | --- | --- |
| 1000–1004 (401) | authentication failed | `auth`; the message says to check the key in Providers |
| 1100 (429) | the account's status is abnormal | `rejected` |
| 1101 (429) | the account is in arrears | `balance` |
| 1102 (429) | the resource package is used up or expired | `balance` |
| 1103 (403) | the account may not use this API or model | `rejected` |
| 1200, 1201 (400) | invalid request or parameter | `rejected` |
| 1202, 1203 (404) | unknown method or resource, such as the model | by the status: `rejected` for a create, `notFound` otherwise |
| 1300, 1301 (400) | platform policy, content safety | `rejected` |
| 1302 (429) | too many requests | `rateLimited` |
| 1303 (429) | more tasks at once than the resource package allows | `rateLimited` |
| 1304 (429) | the account's IP allow list | `rejected` |
| 1305 (403) | the API key's IP allow list | `rejected` |
| 5000–5002 (500, 503, 504) | Kling's own error | by the status: `unknownOutcome` for a create, `network` (asked again) otherwise |

Concurrency counts per account, model, and resource package; a task holds
its place from `submitted` until it ends. Asking about tasks is not limited.

## Left out

- **Multi-shot storyboards.** Not offered in this phase. `multi_shot` is not
  sent, so Kling's default applies on 3.0 and 3.0 Omni: a prompt written in
  Kling's shot format (`shot 1, 3, …; shot 2, 2, …;`) makes several shots.
- **Reference videos, video editing, and motion control** (`feature_video`,
  `base_video`, the motion control endpoints) and the `original` sound that
  goes with them: Kling takes videos only from a web address and has no
  upload endpoint.
- **On 4.0:** HDR (`dynamic_range`), middle frames (Frames has a start and an
  end frame), and the ratio Adaptive, which text to video does not have.
- **Elements and voices** (`element`, `voice` items): they name assets made
  in Kling's element and voice APIs, which a generation card's inputs are not.
- **Negative prompt and CFG scale**: the new API has neither; only the
  legacy API takes a `negative_prompt`. On the new API the prompt holds both
  what to show and what to avoid.
- **Older video models** such as Kling 2.1: the documentation gives them no
  path on the new API.
- **Watermarked results, callbacks, and custom task ids**: BaseHalf asks
  about tasks itself and keeps the video without a watermark.
- **Avatar, lip sync, effects, and audio generation**: not video generation
  of this kind ([non-goals](../providers.md#non-goals)).

## Acceptance criteria

1. The catalog has the provider `kling` with the two regions, one API key,
   and the eight models above with exactly their modes, limits, and parameters.
2. Each mode of each model sends the body above, once, to its path, with the
   key in `Authorization`.
3. Asking about a task maps `submitted`, `processing`, `succeeded`, and
   `failed` as above; the video downloads from the address of the poll, or of
   a new question when the download has none.
4. `cancel` answers false and sends nothing.
5. 401 answers `auth`; each 429 code answers as the error table says (1101
   and 1102 `balance`); a create whose connection drops after it was sent
   answers `unknownOutcome` and was sent once.
6. `check` reports each rule between parameters and refuses WebP and GIF
   images; a refused request sends nothing.

## Image models

### Image sources

Read on 2026-12-03 under `https://kling.ai/document-api/` and
`https://klingai.com/document-api/`, which agree. Only the capability map
shows a date (2026-11-09).

| Page (path) | What it settles |
| --- | --- |
| `api/image/4-0/image-generation`, `api/usage-guide/kling-image-4-0` | `POST /image-generation/kling-4.0` |
| `api/image/3-0-omni/image-omni` | `POST /image-generation/kling-3.0-omni` |
| `api/image/3-0-omni/image-generation` | `POST /image-generation/kling-3.0` |
| `api/image/o1/image-generation` | `POST /image-generation/kling-image-o1` |
| `guides/capability-map/image` | per model: ratios, resolutions, Adaptive (`auto`), series, references |
| `updates/api` | 2026-11-17: Image 4.0; 2026-11-25: Image 3.0, 3.0 Omni, and O1 on the new API |

### Image catalog

Every image model is created at `POST /image-generation/<sent as>`.

| Catalog id | Label | Sent as (`cn`, `intl`) | References |
| --- | --- | --- | --- |
| `kling-image-4.0` | Kling Image 4.0 | `kling-4.0` | 0–10, each at most 30 MB |
| `kling-image-3.0-omni` | Kling Image 3.0 Omni | `kling-3.0-omni` | 0–10, each at most 10 MB |
| `kling-image-3.0` | Kling Image 3.0 | `kling-3.0` | 0–1, at most 10 MB |
| `kling-image-o1` | Kling Image O1 | `kling-image-o1` | 0–10, each at most 10 MB |

- Every image model has the kind `image`, the one mode References
  (`reference`) with `images.min` 0, and runs as a task. Its `outputFormat`
  is `png`: Kling states no format, and its examples are PNG.
- The prompt is always required, and at most 2,500 characters. On Image 4.0
  it is at most 50,000 English characters or 21,000 others, and 10,000 or
  4,200 with more than 7 references, a mix in proportion; the catalog
  declares 50,000, and `check` adds the rest.
- They follow the video models, in this order, which is Kling's own.
- **Kling Image 2.1** (`kling-v2-1`) is left out: it is on the legacy API
  only, and what it adds gives an input a role (a subject, a face, a scene, a
  style), which references in order cannot say.
- Kling deletes results after 30 days; BaseHalf downloads them at once.

### Image inputs

- JPEG and PNG only (`imageFormats: ["png", "jpeg"]`), each side at least
  300 px (`imageMinSide: 300`), width to height between 1:2.5 and 2.5:1
  (`imageAspect: [0.4, 2.5]`). The window draws any other image to PNG.
- An image is its file's bytes as plain base64 without a `data:` prefix, the
  `url` of a `refer_image` item, in order.
- Every item has an `id`, as the video items have
  ([Requests](#requests)), and a mention of the n-th image is written `@` and
  that id, `@image_1` ("used to reference the material as @id in the
  prompt"). An image that the prompt does not name is a reference all the
  same.
- `check` reports a request whose JSON with its images in base64 would be
  larger than the 128 MiB BaseHalf sends.

### Image parameters

| Name | Label | Kind | Values | Default | Models | Sent as |
| --- | --- | --- | --- | --- | --- | --- |
| `ratio` | Ratio | choice, ratio shapes | `16:9`, `9:16`, `1:1`, `4:3`, `3:4`, `3:2`, `2:3`, `21:9`; `adaptive` (Adaptive) on 4.0, 3.0 Omni, and O1 | `adaptive` on 4.0, `16:9` on the others | all | `settings.aspect_ratio`, Adaptive as `auto` |
| `resolution` | Resolution | choice | `2k`, `4k` (2K, 4K) on 4.0; `1k`, `2k`, `4k` on 3.0 Omni; `1k`, `2k` on 3.0 and O1 | `2k` on 4.0, `1k` on the others | all | `settings.resolution` |
| `count` | Images | integer 1–9 | | 1 | all | `settings.n` |

- The defaults are Kling's own.
- 8K of Image 4.0 is not offered: an 8K image may pass the 64 MiB a
  downloaded image may have, and Kling states no format.
- No negative prompt: the new API has none, and the prompt holds what to show
  and what to avoid. No seed and no prompt rewriting. Kling's watermark makes
  a second, marked copy (`watermark_url`) beside the clean `url`, which is the
  one BaseHalf downloads, so no watermark is asked for.

Rules between parameters and inputs, reported by `check`:

| Model | Rule | Source |
| --- | --- | --- |
| O1 | Adaptive needs a reference image | O1 page: "auto is not supported for text-to-image generation" |
| 4.0 | the prompt, English characters and others counted apart | the 4.0 page |

### Image requests

- **Create**, once, with `Authorization: Bearer <key>` and
  `Content-Type: application/json`:

  ```json
  {
    "contents": [
      { "type": "prompt", "text": "<prompt>" },
      { "type": "refer_image", "url": "<base64>", "id": "image_1" }
    ],
    "settings": { "n": 4, "resolution": "4k", "aspect_ratio": "auto" }
  }
  ```

  Nothing else is sent: no `result_type` (Kling's default makes single
  images, not a series), `series_amount`, `element` item, or `options`. The
  answer, the task states, and the errors are those of the videos
  ([Asking about a task](#asking-about-a-task)); a task that succeeded gives
  the `url` of each of its outputs of type `image`, in order, never its
  `watermark_url`.
- The images are on Kling's CDN and are downloaded without the key.
- An image task holds one of the account's places for each image it makes
  (`n`); over the limit, Kling answers 1303 (`rateLimited`).
- **Cancel**: none, as for videos.

### Images left out

- **Kling Image 2.1** ([Image catalog](#image-catalog)).
- **Series** (`result_type: "series"`, `series_amount`) and long images: the
  model may choose how many images it makes, while a generation makes its
  cards before it sends.
- **Elements** (`element` items): assets of Kling's element library, which a
  card's inputs are not.
- **Outpainting**: editing, not generation
  ([non-goals](../providers.md#non-goals)).

### Image open questions

1. The format of the images: not stated; PNG is declared, and an image in
   another format lands under its own extension.
2. How large an 8K image of Image 4.0 is.

### Image acceptance criteria

1. The catalog lists the four image models above, after the video models,
   with the kind `image`, PNG, as tasks, in both regions, with exactly their
   mode, limits, and parameters.
2. Each model's create goes once to its path with the key and the body above,
   its references as plain base64 with their ids.
3. Asking about a task goes to `GET /tasks` and maps `submitted`,
   `processing`, `succeeded` (every image's `url` in order), and `failed`; an
   image downloads without the key.
4. A refused key answers `auth`, a 429 code as the error table says, a refused
   content `rejected`, and a create whose connection drops `unknownOutcome`,
   each after one request.
5. `check` refuses Adaptive without a reference on O1 and a prompt too long
   for 4.0; a refused request sends nothing.

## Verification

`src/vs/platform/basehalfProviders/test/node/kling.test.ts` runs the module
through the provider commands against a local server that answers like Kling,
for the video models and the image models
([Image acceptance criteria](#image-acceptance-criteria)). No test calls Kling
or uses a real key.
