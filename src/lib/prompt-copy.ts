export type CopyStatus = 'idle' | 'copying' | 'copied' | 'error';

export function createPromptCopy(
	writeText: (text: string) => Promise<void>,
	onStatus: (status: CopyStatus) => void
) {
	let status: CopyStatus = 'idle';
	let copyRequest = 0;
	let resetTimer: ReturnType<typeof setTimeout> | undefined;

	function clearResetTimer() {
		clearTimeout(resetTimer);
		resetTimer = undefined;
	}

	function setStatus(next: CopyStatus) {
		status = next;
		onStatus(next);
	}

	return {
		reset() {
			copyRequest++;
			clearResetTimer();
			setStatus('idle');
		},
		async copy(prompt: string) {
			if (status === 'copying') return;
			clearResetTimer();
			const request = ++copyRequest;
			setStatus('copying');
			let result: 'copied' | 'error';
			try {
				await writeText(prompt);
				result = 'copied';
			} catch {
				result = 'error';
			}
			// A previous copy must not update feedback for a newly opened preview.
			if (request !== copyRequest) return;
			setStatus(result);
			if (result === 'copied') {
				resetTimer = setTimeout(() => {
					resetTimer = undefined;
					setStatus('idle');
				}, 2000);
			}
		}
	};
}
