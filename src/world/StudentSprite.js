
import { MAP_OFFSET_Y } from './CampusRenderer.js';

export default class StudentSprite {
    constructor(scene, student, campus, tileX, tileY) {
        this.scene = scene;
        this.student = student;
        this.campus = campus;

        this.tileX = tileX;
        this.tileY = tileY;

        // Movement variables
        this.path = [];
        this.isMoving = false;
        this.pendingAction = null;

        const position = campus.tileToPixel(tileX, tileY);
        const color = parseInt(
            student.color.replace('#', ''), 16
        );

        // Character parts
        const shadow = scene.add.ellipse(
            0, 13, 22, 7, 0x526747, 0.3
        );

        const leftLeg = scene.add.rectangle(
            -5, 9, 7, 10, 0x424957
        );

        const rightLeg = scene.add.rectangle(
            5, 9, 7, 10, 0x424957
        );

        const body = scene.add.rectangle(
            0, 0, 18, 15, color
        );

        const leftArm = scene.add.rectangle(
            -11, 0, 4, 12, 0xeac2a1
        );

        const rightArm = scene.add.rectangle(
            11, 0, 4, 12, 0xeac2a1
        );

        const head = scene.add.rectangle(
            0, -15, 20, 18, 0xeac2a1
        );

        const hair = scene.add.rectangle(
            0, -23, 22, 7, 0x493b35
        );

        const leftEye = scene.add.rectangle(
            -4, -15, 2, 3, 0x493b35
        );

        const rightEye = scene.add.rectangle(
            4, -15, 2, 3, 0x493b35
        );

        // Mood indicator
        this.moodText = scene.add.text(
            0, -43, student.getMood(), {
                fontSize: '19px'
            }
        ).setOrigin(0.5);

        // Student name
        this.nameText = scene.add.text(
            0, 24,
            student.name.replace(' Agent', ''),
            {
                fontSize: '11px',
                fontFamily: 'Arial',
                color: '#ffffff',
                backgroundColor: '#48583e',
                padding: { x: 4, y: 2 }
            }
        ).setOrigin(0.5);

        // Current activity label
        this.activityText = scene.add.text(
            0, 40, 'Idle', {
                fontSize: '11px',
                fontFamily: 'Arial',
                color: '#354b35',
                backgroundColor: '#fffaf0',
                padding: { x: 4, y: 2 }
            }
        ).setOrigin(0.5);

        // Combine character parts
        this.container = scene.add.container(
            position.x,
            position.y + MAP_OFFSET_Y,
            [
                shadow,
                leftLeg,
                rightLeg,
                body,
                leftArm,
                rightArm,
                head,
                hair,
                leftEye,
                rightEye,
                this.moodText,
                this.nameText,
                this.activityText
            ]
        );

        this.container.setDepth(10);

        // Make the student clickable
        this.container.setSize(60, 90);

        this.container.setInteractive({
            useHandCursor: true
        }); 
    }

    // Receive a path calculated by A*
    setPath(path) {
        this.path = path.slice(1);
        this.isMoving = this.path.length > 0;
    }

    // Move to the next tile in the path
    moveOneStep() {
        if (this.path.length === 0) {
            this.isMoving = false;
            return;
        }

        const nextTile = this.path.shift();

        this.tileX = nextTile.x;
        this.tileY = nextTile.y;

        const position = this.campus.tileToPixel(
            this.tileX,
            this.tileY
        );

        this.container.setPosition(
            position.x,
            position.y + MAP_OFFSET_Y
        );

        if (this.path.length === 0) {
            this.isMoving = false;
        }
    }

    // Update mood and activity labels
    update() {
        this.moodText.setText(this.student.getMood());

        if (this.isMoving && this.pendingAction) {
            const building = this.campus.getBuilding(
                this.pendingAction.destination
            );

            this.activityText.setText(
                `To ${building.name}`
            );

        } else if (this.pendingAction) {
            this.activityText.setText('Arrived');

        } else {
            this.activityText.setText(
                this.student.currentActivity
            );
        }
    }
}
