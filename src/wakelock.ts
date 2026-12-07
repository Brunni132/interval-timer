let wakeLock: WakeLockSentinel | null = null
let wakeLockWanted = false
let pendingRequest: Promise<void> | null = null

async function requestWakeLock() {
	try {
		const lock = await navigator.wakeLock.request('screen')
		// The timer may have paused while the browser was granting the request.
		if (!wakeLockWanted) {
			await lock.release()
			return
		}
		wakeLock = lock
		lock.addEventListener('release', () => {
			if (wakeLock === lock) wakeLock = null
		})
	} catch (err) {
		console.error('Could not acquire wake lock:', err)
	}
}

function onVisibilityChange() {
	if (wakeLockWanted && document.visibilityState === 'visible') {
		void acquireWakeLock()
	}
}

export async function acquireWakeLock() {
	wakeLockWanted = true
	document.addEventListener('visibilitychange', onVisibilityChange)
	if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
	if (wakeLock && !wakeLock.released) return
	if (!pendingRequest) {
		pendingRequest = requestWakeLock().finally(() => { pendingRequest = null })
	}
	await pendingRequest
}

export async function releaseWakeLock() {
	wakeLockWanted = false
	document.removeEventListener('visibilitychange', onVisibilityChange)
	const lock = wakeLock
	wakeLock = null
	try {
		await lock?.release()
	} catch (err) {
		console.error('Could not release wake lock:', err)
	}
}
