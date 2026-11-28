
export default class StudentCard {
    constructor(scene, student, x, y) {
        this.scene = scene;
        this.student = student;
        this.x = x;
        this.y = y;

        // Card background
        scene.add.rectangle(
            x, y, 270, 330, 0xfffaf0
        ).setOrigin(0);

        // Colored header
        scene.add.rectangle(
            x, y, 270, 8,
            PhaserColor(student.color)
        ).setOrigin(0);

        // Student name
        scene.add.text(x + 135, y + 22, student.name, {
            fontSize: '22px',
            fontFamily: 'Arial',
            fontStyle: 'bold',
            color: '#354b35'
        }).setOrigin(0.5, 0);

        // Mood emoji
        this.moodText = scene.add.text(
            x + 135, y + 60, student.getMood(), {
                fontSize: '40px'
            }
        ).setOrigin(0.5, 0);

        // Activity label
        this.activityText = scene.add.text(
            x + 135, y + 115, 'Idle', {
                fontSize: '16px',
                fontFamily: 'Arial',
                color: '#555555'
            }
        ).setOrigin(0.5, 0);

        // Attribute bars
        this.bars = {};

        const attributes = [
            ['health', 'Health', 0x65a574],
            ['energy', 'Energy', 0xd5aa45],
            ['stress', 'Stress', 0xd47c7c],
            ['hunger', 'Hunger', 0xd38b53]
        ];

        attributes.forEach((attribute, index) => {
            const [key, label, color] = attribute;

            this.createBar(
                key, label, color,
                x + 20,
                y + 155 + index * 40
            );
        });

        this.update();
    }

    createBar(key, label, color, x, y) {
        this.scene.add.text(x, y, label, {
            fontSize: '14px',
            fontFamily: 'Arial',
            color: '#354b35'
        });

        const valueText = this.scene.add.text(
            x + 230, y, '100', {
                fontSize: '14px',
                color: '#354b35'
            }
        ).setOrigin(1, 0);

        // Empty bar
        this.scene.add.rectangle(
            x, y + 20, 230, 10, 0xe4e4e4
        ).setOrigin(0);

        // Filled bar
        const fill = this.scene.add.rectangle(
            x, y + 20, 230, 10, color
        ).setOrigin(0);

        this.bars[key] = {
            fill,
            valueText
        };
    }

    update() {
        this.moodText.setText(this.student.getMood());

        this.activityText.setText(
            this.student.currentActivity
        );

        Object.keys(this.bars).forEach(key => {
            const value = this.student[key];
            const bar = this.bars[key];

            bar.fill.scaleX = value / 100;
            bar.valueText.setText(
                `${Math.round(value)}/100`
            );
        });
    }
}

function PhaserColor(hex) {
    return parseInt(hex.replace('#', ''), 16);
}
