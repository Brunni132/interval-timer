function announceLast(seconds) {
	return (timeLeft, total) => {
		// if (timeLeft >= 1 && timeLeft <= seconds) beep(440);
		if (timeLeft >= 1 && timeLeft <= seconds) say(String(timeLeft));
	};
}

function* sayAndHold(soundName, options) {
	say(soundName);
	yield* hold(options);
}

function formatTime(s) {
	const m = Math.floor(s / 60);
	const r = s % 60;
	return m ? `${m}m${r ? String(r).padStart(2, '0') : ''}` : `${r}s`;
}

function countSets(elapsed, repTime) {
	const cycleTime = settings.repsPerCycle * repTime;
	const cycle = cycleTime + pauseBetweenReps();
	const completedCycles = Math.floor(elapsed / cycle);
	const cycleElapsed = elapsed % cycle;
	const workElapsed = Math.min(cycleElapsed, cycleTime);
	const isBreak = cycleElapsed >= cycleTime;

	return {
		completedSets: completedCycles * settings.repsPerCycle + Math.floor(workElapsed / repTime),
		remainder: isBreak ? cycle - cycleElapsed : repTime - workElapsed % repTime,
		isBreak,
	};
}

function updateStatus() {
	setLine('status', `${settings.repLength}s reps, 1/${settings.timeSignature}, ${pauseDesc()}, ${formatTime(settings.breakLength)} break`);
}

let lastSets = 0;

function metronomeTick(timeLeft, total) {
	if (skipping()) {
		setLine(0, `${lastSets} completed reps`);
		return;
	}

	const elapsed = total - timeLeft;
	const { completedSets, remainder, isBreak } = countSets(elapsed, settings.repLength);
	lastSets = completedSets;

	setLine('counter', total - timeLeft);
	if (isBreak) {
		setLine(0, `${completedSets} completed reps, break: ${remainder}s left`);

		if (remainder === pauseBetweenReps()) {
			settings.announceTicks ? say('break') : tick(true, true);
		} else {
			tick(false);
		}
	} else {
		setLine(0, `${completedSets} completed reps, ${remainder}s left`);

		if (remainder % settings.timeSignature === 0) {
			settings.announceTicks ? say(Math.floor(remainder / settings.timeSignature).toString()) : tick(true);
		} else {
			tick(false);
		}
	}
	updateStatus();
}

function* metronomeRoutine() {
	while (true) {
		yield* sayAndHold('prepare', { secs: () => settings.prepareTime, bg: 'sky-400', label: 'Prepare', onTick: updateStatus });
		step();
		yield* hold({ secs: 1000, bg: 'amber-400', label: 'Work', onTick: metronomeTick });
		step();
		yield* sayAndHold('break', { secs: () => settings.breakLength, bg: 'purple-600', label: 'Break', onTick: announceLast(5) });
		step();
	}
}

const pauseBetweenReps = () => settings.useDifferentPause || settings.timeSignature;
const pauseDesc = () => settings.repsPerCycle === 1 ? `${pauseBetweenReps()}s pause`
	: settings.repsPerCycle === 2 ? `${pauseBetweenReps()}s pause per pair`
	: `no pause`;

return {
	settings: () => {
		const repLengths = settings.timeSignature === 4 ? [8, 12, 16, 20, 28]
			: settings.timeSignature === 5 ? [10, 15, 20, 30, 45]
			: [20, 30, 40, 50, 60];
		return [
			{ key: 'repLength', label: 'Rep length', options: repLengths.map(seconds => seconds + 's'), values: repLengths, default: repLengths[1] },
			{ key: 'timeSignature', label: 'Accent pattern', options: ['4s', '5s', '10s'], values: [4, 5, 10], default: 5 },
			{ key: 'repsPerCycle', label: 'Add pause', options: ['never', 'each rep', 'each 2 reps'], values: [10000000, 1, 2], default: 1 },
			{ key: 'useDifferentPause', label: '...of', options: ['pattern', '3s', '4s', '5s'], values: [0, 3, 4, 5], default: 0 },
			{ key: 'announceTicks', label: 'Each measure', options: ['accent beat', 'say number'], values: [0, 1], default: 0 },
			{ key: 'breakLength', label: 'Preferred break time', options: ['1 min', '1 min 30', '2 min'], values: [60, 90, 120], default: 90 },
			{ key: 'prepareTime', label: 'Preparation time', options: ['none', '3s', '5s', '10s'], values: [0, 3, 5, 10], default: 5 },
		];
	},

	exos: [
		['Workout', function* () {
			yield* metronomeRoutine();
		}],
		['15sec + 5sec', function* () {
			Object.assign(settings, { repsPerCycle: 1, repLength: 15, timeSignature: 5 });
			yield* metronomeRoutine();
		}],
		['15sec pairs + 5sec', function* () {
			Object.assign(settings, { repsPerCycle: 2, repLength: 15, timeSignature: 5 });
			yield* metronomeRoutine();
		}],
		['30sec pairs', function* () {
			Object.assign(settings, { repsPerCycle: 1, repLength: 30, timeSignature: 10 });
			yield* metronomeRoutine();
		}],
		['1 min break', function* () {
			yield* sayAndHold('break', { secs: 60, bg: 'purple-600', label: 'Break', onTick: announceLast(5) });
		}],
		['1 min 30 break', function* () {
			yield* sayAndHold('break', { secs: 90, bg: 'purple-600', label: 'Break', onTick: announceLast(5) });
		}],
		['2 min break', function* () {
			yield* sayAndHold('break', { secs: 120, bg: 'purple-600', label: 'Break', onTick: announceLast(5) });
		}],
	],
};
