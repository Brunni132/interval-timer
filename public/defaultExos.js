function announceLast(seconds) {
	return (timeLeft, total) => {
		// if (timeLeft >= 1 && timeLeft <= seconds) beep(440);
		if (timeLeft >= 1 && timeLeft <= seconds) say(String(timeLeft));
	};
}

function* sayAndHold(soundName, seconds, bgCol, label, onTick) {
	say(soundName)
	yield* hold(seconds, bgCol, label, onTick)
}

function printSets(elapsed, repTime) {
	// Add a 5 second pause between reps
	const repsPerCycle = settings.pauseEveryLegs;
	const cycle = repsPerCycle * repTime + settings.timeSignature;
	const completedCycles = Math.floor(elapsed / cycle);
	const repsInCycle = Math.min((elapsed % cycle) / repTime, repsPerCycle);
	const series = completedCycles * repsPerCycle + repsInCycle;

	return `${repTime} sec sets: ~${series.toFixed(1)}`
}

function metronomeTick10(timeLeft, total) {
	if (skipping()) return

	const elapsed = total - timeLeft;
	setLine(-1, total - timeLeft)
	setLine(0, printSets(elapsed, settings.repLength));

	if (timeLeft % settings.timeSignature == 0) {
		tick(true);
	}
	else {
		tick(false);
	}
}

function metronomeTick(timeLeft, total) {
	if (!skipping()) tick(false);
}

function* metronomeRoutine() {
	while (true) {
		yield* sayAndHold('prepare', settings.prepareTime, 'sky-400', `Prepare` /*, metronomeTick*/);
		step();
		yield* hold(1000, 'amber-400', 'Work', metronomeTick10);
		step();
		yield* sayAndHold('break', settings.breakLength, 'purple-600', 'Break', announceLast(5));
		step();
	}
}

const repLengths = () => settings.timeSignature === 5
	? [5, 10, 15, 20, 30]
	: [8, 12, 16, 20, 32];

return {
	settings: () => [
		{ key: 'repLength', label: 'Rep length', options: repLengths().map(o => o + "s"), values: repLengths(), default: 2 },
		{ key: 'pauseEveryLegs', label: 'Add pause', options: ['never', 'each rep', 'each 2 reps'], values: [10000000, 1, 2], default: 1 },
		{ key: 'useDifferentPause', label: '...of', options: ['pattern', '3s', '4s', '5s'], values: [0, 3, 4, 5], default: 0 },
		{ key: 'timeSignature', label: 'Accent pattern', options: ['each 4s', 'each 5s'], values: [4, 5], default: 1 },
		{ key: 'announceTicks', label: 'Each measure', options: ['accent beat', 'say number'], values: [0, 1], default: 0 },
		{ key: 'breakLength', label: 'Preferred break time', options: ['1 min', '1 min 30', '2 min'], values: [60, 90, 120], default: 1 },
		{ key: 'prepareTime', label: 'Preparation time', options: ['none', '3s', '5s', '10s'], values: [0, 3, 5, 10], default: 2 },
	],

	exos: [
		['Ticks & 1-minute breaks', function* () {
			yield* metronomeRoutine();
		}],
		['30 sec plank', function* () {
			for (let set = 1; set <= 100; set++) {
				yield* sayAndHold('prepare', 3, 'sky-400', `Prepare #${set}`, announceLast(2));
				step();

				yield* sayAndHold('work', 30, 'red-700', `Work #${set}`, announceLast(2));
				step();

				yield* sayAndHold('rest', 30, 'green-600', `Rest #${set}`);
				step();
			}
		}],
		['60 sec plank', function* () {
			for (let set = 1; set <= 100; set++) {
				yield* sayAndHold('prepare', 3, 'sky-400', `Prepare #${set}`, announceLast(2));
				step();

				yield* sayAndHold('work', 60, 'red-700', `Work #${set}`, announceLast(2));
				step();

				yield* sayAndHold('rest', 60, 'green-600', `Rest #${set}`);
				step();
			}
		}],
		['1 min 30 break', function* () {
			yield* sayAndHold('break', 90, 'purple-600', 'Break', announceLast(5));
		}],
	]
};
