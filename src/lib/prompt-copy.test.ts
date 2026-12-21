import assert from 'node:assert/strict';
import test from 'node:test';
import { createPromptCopy, type CopyStatus } from './prompt-copy.ts';

function deferred() {
	let resolve!: () => void;
	let reject!: (error: Error) => void;
	const promise = new Promise<void>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

test('copies the full prompt unchanged and reports success only after the write completes', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	const prompt = `  A landscape 🌄\n${'with intricate details '.repeat(100)}\n`;
	const writes: string[] = [];
	const statuses: CopyStatus[] = [];
	const write = deferred();
	const copier = createPromptCopy(
		(text) => {
			writes.push(text);
			return write.promise;
		},
		(status) => statuses.push(status)
	);

	const pending = copier.copy(prompt);
	assert.deepEqual(writes, [prompt]);
	assert.deepEqual(statuses, ['copying']);
	write.resolve();
	await pending;
	assert.deepEqual(statuses, ['copying', 'copied']);
	copier.reset();
	assert.equal(statuses.at(-1), 'idle');
});

for (const failure of ['rejected write', 'unavailable clipboard']) {
	test(`reports ${failure} as an error and allows retrying`, async (t) => {
		t.mock.timers.enable({ apis: ['setTimeout'] });
		const statuses: CopyStatus[] = [];
		let attempts = 0;
		const copier = createPromptCopy(
			() => {
				if (++attempts > 1) return Promise.resolve();
				if (failure === 'unavailable clipboard') throw new TypeError('Clipboard unavailable');
				return Promise.reject(new Error('Clipboard permission denied'));
			},
			(status) => statuses.push(status)
		);

		await copier.copy('prompt');
		assert.deepEqual(statuses, ['copying', 'error']);
		t.mock.timers.tick(2000);
		assert.deepEqual(statuses, ['copying', 'error']);
		await copier.copy('prompt');
		assert.deepEqual(statuses, ['copying', 'error', 'copying', 'copied']);
		assert.equal(attempts, 2);
	});
}

test('ignores duplicate copy requests while a write is pending', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	const writes: string[] = [];
	const statuses: CopyStatus[] = [];
	const write = deferred();
	const copier = createPromptCopy(
		(text) => {
			writes.push(text);
			return write.promise;
		},
		(status) => statuses.push(status)
	);

	const pending = copier.copy('first');
	await copier.copy('duplicate');
	assert.deepEqual(writes, ['first']);
	assert.deepEqual(statuses, ['copying']);
	write.resolve();
	await pending;
	assert.deepEqual(statuses, ['copying', 'copied']);
});

for (const outcome of ['success', 'error']) {
	for (const startNewCopy of [false, true]) {
		test(`ignores stale ${outcome} after reset${startNewCopy ? ' during a newer copy' : ''}`, async (t) => {
			t.mock.timers.enable({ apis: ['setTimeout'] });
			const statuses: CopyStatus[] = [];
			const writes: string[] = [];
			const oldWrite = deferred();
			const newWrite = deferred();
			const copier = createPromptCopy(
				(text) => {
					writes.push(text);
					return text === 'old prompt' ? oldWrite.promise : newWrite.promise;
				},
				(status) => statuses.push(status)
			);

			const oldPending = copier.copy('old prompt');
			copier.reset();
			assert.deepEqual(statuses, ['copying', 'idle']);
			const newPending = startNewCopy ? copier.copy('new prompt') : undefined;
			const expectedStatuses = [...statuses];

			if (outcome === 'success') oldWrite.resolve();
			else oldWrite.reject(new Error('Clipboard permission denied'));
			await oldPending;
			assert.deepEqual(statuses, expectedStatuses);

			if (startNewCopy) {
				assert.deepEqual(writes, ['old prompt', 'new prompt']);
				newWrite.resolve();
				await newPending;
				assert.deepEqual(statuses, [...expectedStatuses, 'copied']);
			}
		});
	}
}

test('clears successful copy feedback after two seconds', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	const statuses: CopyStatus[] = [];
	const copier = createPromptCopy(
		() => Promise.resolve(),
		(status) => statuses.push(status)
	);

	await copier.copy('prompt');
	t.mock.timers.tick(1999);
	assert.deepEqual(statuses, ['copying', 'copied']);
	t.mock.timers.tick(1);
	assert.deepEqual(statuses, ['copying', 'copied', 'idle']);
});

test('restarts the feedback delay after a repeat copy finishes', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	const statuses: CopyStatus[] = [];
	const repeatWrite = deferred();
	const copier = createPromptCopy(
		(text) => (text === 'repeat' ? repeatWrite.promise : Promise.resolve()),
		(status) => statuses.push(status)
	);

	await copier.copy('first');
	t.mock.timers.tick(1500);
	const pending = copier.copy('repeat');
	t.mock.timers.tick(2000);
	assert.deepEqual(statuses, ['copying', 'copied', 'copying']);

	repeatWrite.resolve();
	await pending;
	t.mock.timers.tick(1999);
	assert.deepEqual(statuses, ['copying', 'copied', 'copying', 'copied']);
	t.mock.timers.tick(1);
	assert.deepEqual(statuses, ['copying', 'copied', 'copying', 'copied', 'idle']);
});

test('reset cancels the feedback timer so it cannot affect another preview', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	const statuses: CopyStatus[] = [];
	const copier = createPromptCopy(
		() => Promise.resolve(),
		(status) => statuses.push(status)
	);

	await copier.copy('old prompt');
	t.mock.timers.tick(1000);
	copier.reset();
	t.mock.timers.tick(2000);
	assert.deepEqual(statuses, ['copying', 'copied', 'idle']);
});
