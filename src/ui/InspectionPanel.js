
export default class InspectionPanel {
    constructor(scene) {
        this.scene = scene;
        this.selectedSprite = null;

        const background = scene.add.rectangle(
            0, 0, 300, 405, 0xfffaf0
        ).setOrigin(0).setStrokeStyle(3, 0x536b4c);

        // Panel title
        this.title = scene.add.text(
            16, 15, 'Student', {
                fontSize: '22px',
                fontFamily: 'Arial',
                fontStyle: 'bold',
                color: '#354b35'
            }
        );

        this.strategyText = scene.add.text(
            16, 45, '', {
                fontSize: '13px',
                color: '#687565'
            }
        );

        this.moodText = scene.add.text(
            16, 68, '', {
                fontSize: '22px'
            }
        );

        // Close button
        const closeButton = scene.add.text(
            270, 10, 'X', {
                fontSize: '20px',
                fontStyle: 'bold',
                color: '#536b4c'
            }
        ).setInteractive({ useHandCursor: true });

        closeButton.on('pointerdown', () => {
            this.hide();
        });

        this.container = scene.add.container(
            645, 90,
            [
                background,
                this.title,
                this.strategyText,
                this.moodText,
                closeButton
            ]
        );

        this.container.setDepth(50);

        // Attribute bars
        this.bars = {};

        this.createBar('Health', 110, 0x75a77a);
        this.createBar('Energy', 155, 0xd9b65d);
        this.createBar('Stress', 200, 0xd98282);
        this.createBar('Hunger', 245, 0xd69c65);

        // Current activity
        this.activityText = scene.add.text(
            16, 292, '', {
                fontSize: '14px',
                color: '#354b35',
                fontFamily: 'Arial'
            }
        );

        this.locationText = scene.add.text(
            16, 315, '', {
                fontSize: '14px',
                color: '#354b35',
                fontFamily: 'Arial'
            }
        );

        this.descriptionText = scene.add.text(
            16, 345, '', {
                fontSize: '13px',
                color: '#536b4c',
                fontFamily: 'Arial',
                wordWrap: { width: 268 }
            }
        );

        this.container.add([
            this.activityText,
            this.locationText,
            this.descriptionText
        ]);

        this.container.setVisible(false);
    }

    createBar(name, y, color) {
        const label = this.scene.add.text(
            16, y, name, {
                fontSize: '14px',
                color: '#354b35'
            }
        );

        const valueText = this.scene.add.text(
            284, y, '100/100', {
                fontSize: '13px',
                color: '#354b35'
            }
        ).setOrigin(1, 0);

        const background = this.scene.add.rectangle(
            16, y + 21, 268, 12, 0xe4e1d8
        ).setOrigin(0);

        const fill = this.scene.add.rectangle(
            16, y + 21, 268, 12, color
        ).setOrigin(0);

        this.container.add([
            label,
            valueText,
            background,
            fill
        ]);

        this.bars[name.toLowerCase()] = {
            fill,
            valueText
        };
    }

    
    show(sprite) {
        const wasVisible = this.container.visible;

        // Stop any previous animation
        this.scene.tweens.killTweensOf(this.container);

        this.selectedSprite = sprite;
        this.container.setVisible(true);

        // Immediately update student information
        this.update();

        if (!wasVisible) {
            // Cute pop-up animation
            this.container.setAlpha(0);
            this.container.setScale(0.92);
            this.container.setPosition(655, 100);

            this.scene.tweens.add({
                targets: this.container,
                alpha: 1,
                scale: 1,
                x: 645,
                y: 90,
                duration: 300,
                ease: 'Back.easeOut'
            });

        } else {
            // Quick animation when switching students
            this.container.setPosition(645, 90);
            this.container.setScale(0.98);
            this.container.setAlpha(0.75);

            this.scene.tweens.add({
                targets: this.container,
                alpha: 1,
                scale: 1,
                duration: 150,
                ease: 'Sine.easeOut'
            });
        }
    }


    
    hide() {
        this.scene.tweens.killTweensOf(this.container);

        this.selectedSprite = null;

        this.scene.tweens.add({
            targets: this.container,
            alpha: 0,
            scale: 0.95,
            duration: 150,
            ease: 'Sine.easeIn',

            onComplete: () => {
                this.container.setVisible(false);
                this.container.setAlpha(1);
                this.container.setScale(1);
            }
        });
    }


    update() {
        if (!this.selectedSprite) return;

        const sprite = this.selectedSprite;
        const student = sprite.student;

        this.title.setText(student.name);
        this.title.setColor(student.color);
        this.moodText.setText(student.getMood());

        const strategies = {
            random: {
                name: 'Random decision-making',
                description:
                    'Selects activities randomly.'
            },
            rule: {
                name: 'Rule-based decision-making',
                description:
                    'Follows predefined attribute thresholds.'
            },
            rational: {
                name: 'Utility-based prototype',
                description:
                    'Evaluates activity scores based on current needs.'
            }
        };

        const strategy = strategies[student.agentType];

        this.strategyText.setText(strategy.name);
        this.descriptionText.setText(strategy.description);

        // Update all four attribute bars
        for (const key of Object.keys(this.bars)) {
            const value = Math.max(
                0, Math.min(100, student[key])
            );

            this.bars[key].fill.setDisplaySize(
                268 * value / 100, 12
            );

            this.bars[key].valueText.setText(
                `${Math.round(value)}/100`
            );
        }

        // Display activity and location
        this.activityText.setText(
            `Activity: ${sprite.activityText.text}`
        );

        if (sprite.pendingAction) {
            const building = sprite.campus.getBuilding(
                sprite.pendingAction.destination
            );

            this.locationText.setText(
                `Destination: ${building.name}`
            );
        } else {
            this.locationText.setText(
                `Tile: (${sprite.tileX}, ${sprite.tileY})`
            );
        }
    }
}
