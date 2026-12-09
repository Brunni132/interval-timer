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
	const repsPerCycle = settings.pauseEveryLegs;
	const measure = settings.timeSignature;
	const workTime = repsPerCycle * repTime;
	const cycle = workTime + measure;
	const completedCycles = Math.floor(elapsed / cycle);
	const cycleElapsed = elapsed % cycle;
	const workElapsed = Math.min(cycleElapsed, workTime);

	return {
		completedSets: completedCycles * repsPerCycle + Math.floor(workElapsed / repTime),
		remainder: workElapsed % repTime,
		isBreak: cycleElapsed >= workTime,
	};
}

function metronomeTick(timeLeft, total) {
	if (skipping()) return

	const elapsed = total - timeLeft;
	const repTime = settings.repLength;
	const { completedSets, remainder, isBreak } = printSets(elapsed, repTime);
	setLine(-1, total - timeLeft)
	if (isBreak) {
		setLine(0, `${completedSets} reps (break)`);
	} else {
		setLine(0, `${completedSets} reps + ${remainder}/${settings.repLength} sec`);
	}

	if (timeLeft % settings.timeSignature == 0) {
		if (settings.announceTicks === 0) tick(true);
	}
	else {
		tick(false);
	}
}

function* metronomeRoutine() {
	while (true) {
		yield* sayAndHold('prepare', settings.prepareTime, 'sky-400', `Prepare`);
		step();
		yield* hold(1000, 'amber-400', 'Work', metronomeTick);
		step();
		yield* sayAndHold('break', settings.breakLength, 'purple-600', 'Break', announceLast(5));
		step();
	}
}

return {
	settings: () => {
		const repLengths = settings.timeSignature === 4 ? [8, 12, 16, 20, 32] : [5, 10, 15, 20, 30];
		return [
			{ key: 'repLength', label: 'Rep length', options: repLengths.map(seconds => seconds + 's'), values: repLengths, default: repLengths[2] },
			{ key: 'pauseEveryLegs', label: 'Add pause', options: ['never', 'each rep', 'each 2 reps'], values: [10000000, 1, 2], default: 1 },
			{ key: 'useDifferentPause', label: '...of', options: ['pattern', '3s', '4s', '5s'], values: [0, 3, 4, 5], default: 0 },
			{ key: 'timeSignature', label: 'Accent pattern', options: ['each 4s', 'each 5s'], values: [4, 5], default: 5 },
			{ key: 'announceTicks', label: 'Each measure', options: ['accent beat', 'say number'], values: [0, 1], default: 0 },
			{ key: 'breakLength', label: 'Preferred break time', options: ['1 min', '1 min 30', '2 min'], values: [60, 90, 120], default: 90 },
			{ key: 'prepareTime', label: 'Preparation time', options: ['none', '3s', '5s', '10s'], values: [0, 3, 5, 10], default: 5 },
		];
	},

	exos: [
		['Workout', function* () {
			settings.pauseEveryLegs = 1;
			yield* metronomeRoutine();
		}],
		['Workout (alternating legs)', function* () {
			settings.pauseEveryLegs = 2;
			yield* metronomeRoutine();
		}],
		['1 min break', function* () {
			yield* sayAndHold('break', 60, 'purple-600', 'Break', announceLast(5));
		}],
		['1 min 30 break', function* () {
			yield* sayAndHold('break', 90, 'purple-600', 'Break', announceLast(5));
		}],
	]
};
