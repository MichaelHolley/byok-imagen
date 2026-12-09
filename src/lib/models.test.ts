import assert from 'node:assert/strict';
import test from 'node:test';
import { MODELS, modelName, requestableAspectRatio, SIZES } from './models.ts';

test('offers Auto and unique concrete sizes supported by the model catalogue', () => {
	const supported = new Set(
		MODELS.flatMap((model) => model.aspectRatios).filter((ratio) => ratio !== 'auto')
	);
	const selectable = SIZES.map((size) => size.id);

	assert.equal(new Set(selectable).size, selectable.length);
	assert.ok(selectable.includes('auto'));
	for (const size of selectable.filter((size) => size !== 'auto')) {
		assert.ok(supported.has(size));
	}
});

test('leaves Auto unset for every model, including those without an auto parameter', () => {
	for (const model of MODELS) {
		assert.equal(requestableAspectRatio(model.id, 'auto'), null, model.id);
	}
	assert.equal(requestableAspectRatio('unknown/model', 'auto'), null);
});

const nanoBanana3Id = 'google/gemini-nano-banana-3';
const nanoBanana3AspectRatios = [
	'1:1',
	'1:4',
	'1:8',
	'2:3',
	'3:2',
	'3:4',
	'4:1',
	'4:3',
	'4:5',
	'5:4',
	'8:1',
	'9:16',
	'16:9',
	'21:9'
];

test('offers Nano Banana 3 with the OpenRouter image descriptor', () => {
	assert.deepEqual(
		MODELS.filter((model) => model.id === nanoBanana3Id),
		[
			{
				id: nanoBanana3Id,
				name: 'Nano Banana 3',
				note: 'Google',
				aspectRatios: nanoBanana3AspectRatios,
				pricing: '$'
			}
		]
	);
	assert.equal(modelName(nanoBanana3Id), 'Nano Banana 3');
});

test('preserves every supported aspect ratio and leaves Auto unset for Nano Banana 3', () => {
	for (const ratio of nanoBanana3AspectRatios) {
		assert.equal(requestableAspectRatio(nanoBanana3Id, ratio), ratio);
	}
	assert.equal(requestableAspectRatio(nanoBanana3Id, 'auto'), null);
});

for (const variant of ['Sunburst', 'Flare']) {
	const id = `openai/gpt-image-2.6-${variant.toLowerCase()}`;
	const aspectRatios = ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9', 'auto'];

	test(`offers GPT Image 2.6 ${variant} with the OpenRouter image descriptor`, () => {
		assert.deepEqual(
			MODELS.filter((model) => model.id === id),
			[
				{
					id,
					name: `GPT Image 2.6 ${variant}`,
					note: 'OpenAI',
					aspectRatios,
					pricing: '$$$'
				}
			]
		);
		assert.equal(modelName(id), `GPT Image 2.6 ${variant}`);
	});

	test(`resolves exact and closest aspect ratios for GPT Image 2.6 ${variant}`, () => {
		for (const ratio of aspectRatios.filter((ratio) => ratio !== 'auto')) {
			assert.equal(requestableAspectRatio(id, ratio), ratio);
		}
		assert.equal(requestableAspectRatio(id, '4:5'), '3:4');
		assert.equal(requestableAspectRatio(id, '5:4'), '4:3');
		assert.equal(requestableAspectRatio(id, '8:1'), '21:9');
		assert.equal(requestableAspectRatio(id, '1:8'), '9:16');
		for (const { id: size } of SIZES.filter((size) => size.id !== 'auto')) {
			assert.ok(aspectRatios.includes(requestableAspectRatio(id, size)!));
		}
	});
}

test('omits aspect ratios for parameterless and unknown models', () => {
	assert.equal(requestableAspectRatio('meta/muse-image', '16:9'), null);
	assert.equal(requestableAspectRatio('unknown/model', '16:9'), null);
});
