
export default class Clock {
    constructor() {
        this.day = 1;
        this.hour = 7;
        this.minute = 0;

        this.maxDays = 14;
        this.minutesPerTick = 15;

        this.speed = 1;
        this.paused = false;
        this.finished = false;
    }

    tick() {
        if (this.paused || this.finished) {
            return;
        }

        this.minute += this.minutesPerTick;

        if (this.minute >= 60) {
            this.minute -= 60;
            this.hour++;
        }

        if (this.hour >= 24) {
            if (this.day >= this.maxDays) {
                this.hour = 23;
                this.minute = 59;
                this.finished = true;
                return;
            }

            this.hour = 0;
            this.day++;
        }
    }

    getTime() {
        const hours = String(this.hour).padStart(2, '0');
        const minutes = String(this.minute).padStart(2, '0');

        return `${hours}:${minutes}`;
    }

    getPeriod() {
        if (this.hour >= 6 && this.hour < 18) {
            return 'Day';
        }

        if (this.hour >= 18 && this.hour < 22) {
            return 'Evening';
        }

        return 'Night';
    }

    setSpeed(speed) {
        this.speed = speed;
    }

    togglePause() {
        this.paused = !this.paused;
    }
}
