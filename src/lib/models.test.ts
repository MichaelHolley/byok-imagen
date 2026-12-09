import assert from 'node:assert/strict';
import test from 'node:test';
import { MODELS, modelName, requestableAspectRatio, SIZES } from './models.ts';

test('offers Auto and unique concrete aspect ratios', () => {
	const selectable = SIZES.map((size) => size.id);

	assert.equal(new Set(selectable).size, selectable.length);
	assert.ok(selectable.includes('auto'));
	for (const size of selectable.filter((size) => size !== 'auto')) {
		assert.match(size, /^[1-9]\d*:[1-9]\d*$/);
	}
});

test('resolves display names from the current catalogue and falls back to unknown IDs', () => {
	for (const model of MODELS) {
		assert.equal(modelName(model.id), model.name);
	}
	assert.equal(modelName('unknown/model'), 'unknown/model');
});

test('leaves Auto unset for every model, including those without an auto parameter', () => {
	for (const model of MODELS) {
		assert.equal(requestableAspectRatio(model.id, 'auto'), null, model.id);
	}
	assert.equal(requestableAspectRatio('unknown/model', 'auto'), null);
});

test('preserves concrete aspect ratios supported by each model', () => {
	for (const model of MODELS) {
		for (const ratio of model.aspectRatios.filter((ratio) => ratio !== 'auto')) {
			assert.equal(requestableAspectRatio(model.id, ratio), ratio, `${model.id}: ${ratio}`);
		}
	}
});

test('maps unsupported sizes to a numerically closest concrete aspect ratio', () => {
	const value = (ratio: string) => {
		const [width, height] = ratio.split(':').map(Number);
		return width / height;
	};

	for (const model of MODELS) {
		const ratios = model.aspectRatios.filter((ratio) => ratio !== 'auto');
		if (ratios.length === 0) continue;

		for (const { id: size } of SIZES) {
			if (size === 'auto' || ratios.includes(size)) continue;

			const result = requestableAspectRatio(model.id, size);
			const context = `${model.id}: ${size}`;
			assert.ok(result !== null && ratios.includes(result), context);
			const distance = Math.abs(value(result) - value(size));
			for (const ratio of ratios) {
				assert.ok(distance <= Math.abs(value(ratio) - value(size)), context);
			}
		}
	}
});

test('omits aspect ratios for models without concrete ratios and unknown models', () => {
	for (const model of MODELS) {
		if (model.aspectRatios.some((ratio) => ratio !== 'auto')) continue;
		for (const { id: size } of SIZES) {
			assert.equal(requestableAspectRatio(model.id, size), null, `${model.id}: ${size}`);
		}
	}
	assert.equal(requestableAspectRatio('unknown/model', '16:9'), null);
});
