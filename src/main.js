
import Phaser from 'phaser';

import SimulationEngine from './simulation/SimulationEngine.js';
import CampusRenderer from './world/CampusRenderer.js';
import StudentSprite from './world/StudentSprite.js';
import InspectionPanel from './ui/InspectionPanel.js';

class CampusScene extends Phaser.Scene {
    constructor() {
        super('CampusScene');
    }

    create() {
        this.cameras.main.setBackgroundColor('#f5eedc');
        this.engine = new SimulationEngine({
            createMovement: (student, campus, x, y) =>
                new StudentSprite(this, student, campus, x, y)
        });
        this.clock = this.engine.clock;
        this.campus = this.engine.campus;
        this.students = this.engine.students;
        this.studentSprites = this.engine.movements;

        this.campusRenderer = new CampusRenderer(
            this, this.campus
        );

        // Day-night lighting overlay
        this.lightingOverlay = this.add.rectangle(
            480, 305, 960, 480, 0x354361, 0
        ).setDepth(20);

        // Header
        this.add.rectangle(
            0, 0, 960, 65, 0xf5eedc
        ).setOrigin(0).setDepth(30);

        this.titleText = this.add.text(
            480, 10, 'UniLife AI', {
                fontSize: '25px',
                fontFamily: 'Arial',
                fontStyle: 'bold',
                color: '#354b35'
            }
        ).setOrigin(0.5, 0).setDepth(31);

        this.subtitleText = this.add.text(
            480, 39, 'The Road to Finals', {
                fontSize: '14px',
                fontFamily: 'Arial',
                color: '#354b35'
            }
        ).setOrigin(0.5, 0).setDepth(31);

        // Clock display
        this.dayText = this.add.text(
            15, 10, 'Day 1 / 14', {
                fontSize: '18px',
                fontFamily: 'Arial',
                fontStyle: 'bold',
                color: '#354b35'
            }
        ).setDepth(31);

        this.timeText = this.add.text(
            15, 35, '07:00', {
                fontSize: '20px',
                fontFamily: 'Arial',
                color: '#354b35'
            }
        ).setDepth(31);

        this.periodText = this.add.text(
            945, 20, 'Day', {
                fontSize: '20px',
                fontFamily: 'Arial',
                color: '#354b35'
            }
        ).setOrigin(1, 0).setDepth(31);

        // Create the student inspection panel
        this.inspectionPanel = new InspectionPanel(this);

        // Initialize students and click interactions
        this.studentSprites.forEach(sprite => {
            sprite.pendingAction = null;

            sprite.container.on('pointerdown', () => {
                this.inspectionPanel.show(sprite);
            });
        });

        // Bottom toolbar
        this.add.rectangle(
            0, 545, 960, 55, 0xf5eedc
        ).setOrigin(0).setDepth(30);

        this.pauseButton = this.createButton(
            15, 554, 'Pause', () => {
                this.clock.togglePause();

                this.pauseButton.setText(
                    this.clock.paused ? 'Resume' : 'Pause'
                );
            }
        );

        this.speedButtons = [];

        [1, 2, 5].forEach((speed, index) => {
            const button = this.createButton(
                165 + index * 75,
                554,
                `${speed}x`,
                () => this.changeSpeed(speed)
            );

            this.speedButtons.push(button);
        });

        this.add.text(
            940, 572, 'Campus Simulation', {
                fontSize: '15px',
                fontFamily: 'Arial',
                color: '#536b4c'
            }
        ).setOrigin(1, 0.5).setDepth(31);

        // Simulation timer
        this.clockTimer = this.time.addEvent({
            delay: 1000,
            callback: this.updateClock,
            callbackScope: this,
            loop: true
        });

        this.changeSpeed(1);
        this.updateLighting();
    }

    createButton(x, y, label, callback) {
        const button = this.add.text(x, y, label, {
            fontSize: '17px',
            fontFamily: 'Arial',
            color: '#ffffff',
            backgroundColor: '#536b4c',
            padding: {
                x: 15,
                y: 8
            }
        }).setDepth(31);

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

    resolveStudentOverlap() {
        const groups = new Map();

        // Group students occupying the same tile
        this.studentSprites.forEach(sprite => {
            const key = `${sprite.tileX},${sprite.tileY}`;

            if (!groups.has(key)) {
                groups.set(key, []);
            }

            groups.get(key).push(sprite);
        });

        // Spread overlapping students apart
        groups.forEach(group => {
            const spacing = 70;

            group.forEach((sprite, index) => {
                const offsetX =
                    (index - (group.length - 1) / 2)
                    * spacing;

                const position = this.campus.tileToPixel(
                    sprite.tileX,
                    sprite.tileY
                );

                sprite.container.setPosition(
                    position.x + offsetX,
                    position.y + 65
                );
            });
        });
    }


    updateClock() {
        if (!this.engine.tick()) return;

        this.dayText.setText(
            `Day ${this.clock.day} / ${this.clock.maxDays}`
        );

        this.timeText.setText(this.clock.getTime());
        this.periodText.setText(this.clock.getPeriod());

        this.studentSprites.forEach(sprite => {
            sprite.update();
        });

        this.resolveStudentOverlap();

        this.inspectionPanel.update();

        this.updateLighting();

        if (this.clock.finished) {
            this.subtitleText.setText('Simulation Complete!');
            this.clockTimer.remove();
        }
    }

    updateLighting() {
        const period = this.clock.getPeriod();

        if (period === 'Day') {
            this.lightingOverlay.setAlpha(0);
        } else if (period === 'Evening') {
            this.lightingOverlay.setFillStyle(0xe6a45c);
            this.lightingOverlay.setAlpha(0.2);
        } else {
            this.lightingOverlay.setFillStyle(0x24365e);
            this.lightingOverlay.setAlpha(0.48);
        }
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
