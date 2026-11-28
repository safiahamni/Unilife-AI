
import Phaser from 'phaser';
import Clock from './simulation/Clock.js';
import Student from './simulation/Student.js';
import { ACTIVITIES } from './simulation/Activities.js';
import StudentCard from './ui/StudentCard.js';

class CampusScene extends Phaser.Scene {
    constructor() {
        super('CampusScene');
    }

    create() {
        this.clock = new Clock();

        this.cameras.main.setBackgroundColor('#b5d29a');

        // Game title
        this.titleText = this.add.text(
            480, 25, 'UniLife AI', {
                fontSize: '32px',
                fontFamily: 'Arial',
                fontStyle: 'bold',
                color: '#354b35'
            }
        ).setOrigin(0.5, 0);

        this.subtitleText = this.add.text(
            480, 65, 'The Road to Finals', {
                fontSize: '18px',
                fontFamily: 'Arial',
                color: '#354b35'
            }
        ).setOrigin(0.5, 0);

        // Clock display
        this.dayText = this.add.text(20, 20, 'Day 1 / 14', {
            fontSize: '20px',
            color: '#354b35',
            fontStyle: 'bold'
        });

        this.timeText = this.add.text(20, 50, '07:00', {
            fontSize: '24px',
            color: '#354b35'
        });

        this.periodText = this.add.text(20, 80, 'Day', {
            fontSize: '16px',
            color: '#354b35'
        });

        // Create three students
        this.students = [
            new Student('Random Agent', 'random', '#c77949'),
            new Student('Rule-based Agent', 'rule', '#528ab8'),
            new Student('Rational Agent', 'rational', '#9573bd')
        ];

        // Create student cards
        this.studentCards = this.students.map(
            (student, index) => {
                return new StudentCard(
                    this,
                    student,
                    45 + index * 300,
                    150
                );
            }
        );

        // Temporary activities for testing
        this.students[0].startActivity(
            'Study', ACTIVITIES.Study
        );

        this.students[1].startActivity(
            'Exercise', ACTIVITIES.Exercise
        );

        this.students[2].startActivity(
            'Sleep', ACTIVITIES.Sleep
        );

        // Pause button
        this.pauseButton = this.createButton(
            20, 540, 'Pause', () => {
                this.clock.togglePause();

                this.pauseButton.setText(
                    this.clock.paused ? 'Resume' : 'Pause'
                );
            }
        );

        // Speed buttons
        this.speedButtons = [];

        [1, 2, 5].forEach((speed, index) => {
            const button = this.createButton(
                200 + index * 90,
                540,
                `${speed}x`,
                () => this.changeSpeed(speed)
            );

            this.speedButtons.push(button);
        });

        // Simulation timer
        this.clockTimer = this.time.addEvent({
            delay: 1000,
            callback: this.updateClock,
            callbackScope: this,
            loop: true
        });

        this.changeSpeed(1);
        this.updateLighting();
        this.studentCards.forEach(card => card.update());
    }

    createButton(x, y, label, callback) {
        const button = this.add.text(x, y, label, {
            fontSize: '20px',
            fontFamily: 'Arial',
            color: '#ffffff',
            backgroundColor: '#536b4c',
            padding: {
                x: 16,
                y: 10
            }
        });

        button.setInteractive({ useHandCursor: true });
        button.on('pointerdown', callback);

        return button;
    }

    changeSpeed(speed) {
        this.clock.setSpeed(speed);
        this.clockTimer.timeScale = speed;

        this.speedButtons.forEach((button, index) => {
            const speeds = [1, 2, 5];

            button.setBackgroundColor(
                speeds[index] === speed
                    ? '#b08a45'
                    : '#536b4c'
            );
        });
    }

    updateClock() {
        if (this.clock.paused || this.clock.finished) {
            return;
        }

        // Get the period of the current interval
        const period = this.clock.getPeriod();

        // Update every student
        this.students.forEach(student => {
            student.tick(period);
        });

        // Advance the shared clock
        this.clock.tick();

        // Update the interface
        this.dayText.setText(
            `Day ${this.clock.day} / ${this.clock.maxDays}`
        );

        this.timeText.setText(this.clock.getTime());
        this.periodText.setText(this.clock.getPeriod());

        this.studentCards.forEach(card => {
            card.update();
        });

        this.updateLighting();

        if (this.clock.finished) {
            this.subtitleText.setText('Simulation Complete!');
            this.clockTimer.remove();
        }
    }

    updateLighting() {
        const period = this.clock.getPeriod();

        let backgroundColor;
        let textColor;

        if (period === 'Day') {
            backgroundColor = '#b5d29a';
            textColor = '#354b35';
        } else if (period === 'Evening') {
            backgroundColor = '#e6bc91';
            textColor = '#624c37';
        } else {
            backgroundColor = '#354361';
            textColor = '#ffffff';
        }

        this.cameras.main.setBackgroundColor(backgroundColor);

        this.titleText.setColor(textColor);
        this.subtitleText.setColor(textColor);
        this.dayText.setColor(textColor);
        this.timeText.setColor(textColor);
        this.periodText.setColor(textColor);
    }
}

const config = {
    type: Phaser.AUTO,
    width: 960,
    height: 600,
    parent: 'game-container',
    pixelArt: true,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: [CampusScene]
};

const game = new Phaser.Game(config);
