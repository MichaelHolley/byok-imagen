export type CopyStatus = 'idle' | 'copying' | 'copied' | 'error';

export function createPromptCopy(
	writeText: (text: string) => Promise<void>,
	onStatus: (status: CopyStatus) => void
) {
	let status: CopyStatus = 'idle';
	let copyRequest = 0;

	function setStatus(next: CopyStatus) {
		status = next;
		onStatus(next);
	}

	return {
		reset() {
			copyRequest++;
			setStatus('idle');
		},
		async copy(prompt: string) {
			if (status === 'copying') return;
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
			if (request === copyRequest) setStatus(result);
		}
	};
}
