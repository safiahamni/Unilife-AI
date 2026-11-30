
import {
    SUBJECTS,
    ASSIGNMENTS
} from '../simulation/AcademicConfig.js';

import {
    FATIGUE_STATES
} from '../ai/FatigueConfig.js';

export default class InspectionPanel {
    constructor(scene) {
        this.scene = scene;
        this.selectedSprite = null;
        this.activeTab = 'status';

        const background = scene.add.rectangle(
            0, 0, 300, 440, 0xfffaf0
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
            16, 65, '', {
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

 
        // Tab buttons
        this.statusButton = this.createTabButton(
            16, 100, 'Status', 'status'
        );

        this.academicButton = this.createTabButton(
            108, 100, 'Academic', 'academic'
        );

        this.hmmButton = this.createTabButton(
            200, 100, 'HMM', 'hmm'
        );

        // Separate containers for each tab
        this.statusContent = scene.add.container(0, 0);
        this.academicContent = scene.add.container(0, 0);
        this.hmmContent = scene.add.container(0, 0);

        this.container.add([
            this.statusContent,
            this.academicContent,
            this.hmmContent
        ]);

        this.createStatusContent();
        this.createAcademicContent();
        this.createHMMContent();

        this.switchTab('status');


        this.container.setVisible(false);
    }

    createTabButton(x, y, label, tab) {
        const button = this.scene.add.text(
            x, y, label, {
                fontSize: '14px',
                fontFamily: 'Arial',
                fontStyle: 'bold',
                color: '#ffffff',
                backgroundColor: '#536b4c',
                fixedWidth: 84,
                align: 'center',
                padding: {
                    y: 7
                }
            }
        ).setInteractive({ useHandCursor: true });

        button.on('pointerdown', () => {
            this.switchTab(tab);
        });

        this.container.add(button);

        return button;
    }

    
    switchTab(tab) {
        this.activeTab = tab;

        this.statusContent.setVisible(
            tab === 'status'
        );

        this.academicContent.setVisible(
            tab === 'academic'
        );

        this.hmmContent.setVisible(
            tab === 'hmm'
        );

        this.statusButton.setBackgroundColor(
            tab === 'status'
                ? '#536b4c'
                : '#a4ad9b'
        );

        this.academicButton.setBackgroundColor(
            tab === 'academic'
                ? '#536b4c'
                : '#a4ad9b'
        );

        this.hmmButton.setBackgroundColor(
            tab === 'hmm'
                ? '#536b4c'
                : '#a4ad9b'
        );

        this.update();
    }

    // -----------------------------
    // STATUS TAB
    // -----------------------------

    createStatusContent() {
        this.bars = {};

        this.createBar('Health', 142, 0x75a77a);
        this.createBar('Energy', 182, 0xd9b65d);
        this.createBar('Stress', 222, 0xd98282);
        this.createBar('Hunger', 262, 0xd69c65);

        this.activityText = this.scene.add.text(
            16, 307, '', {
                fontSize: '13px',
                color: '#354b35',
                fontFamily: 'Arial',
                wordWrap: { width: 268 }
            }
        );

        this.locationText = this.scene.add.text(
            16, 344, '', {
                fontSize: '13px',
                color: '#354b35',
                fontFamily: 'Arial'
            }
        );

        this.descriptionText = this.scene.add.text(
            16, 373, '', {
                fontSize: '13px',
                color: '#536b4c',
                fontFamily: 'Arial',
                wordWrap: { width: 268 }
            }
        );

        this.statusContent.add([
            this.activityText,
            this.locationText,
            this.descriptionText
        ]);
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
            16, y + 19, 268, 10, 0xe4e1d8
        ).setOrigin(0);

        const fill = this.scene.add.rectangle(
            16, y + 19, 268, 10, color
        ).setOrigin(0);

        this.statusContent.add([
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

    // -----------------------------
    // ACADEMIC TAB
    // -----------------------------

    createAcademicContent() {
        this.subjectBars = {};
        this.assignmentBars = {};
        this.examTexts = {};

        this.createSectionTitle(
            'Subject Mastery', 139
        );

        SUBJECTS.forEach((subject, index) => {
            const y = 161 + index * 29;

            this.subjectBars[subject.id] =
                this.createAcademicBar(
                    subject.name,
                    y,
                    parseInt(
                        subject.color.replace('#', ''),
                        16
                    )
                );
        });

        this.createSectionTitle(
            'Assignments', 251
        );

        ASSIGNMENTS.forEach((assignment, index) => {
            const y = 273 + index * 32;

            this.assignmentBars[assignment.id] =
                this.createAcademicBar(
                    assignment.name,
                    y,
                    0x75a77a
                );
        });

        this.createSectionTitle(
            'Final Exams', 375
        );

        SUBJECTS.forEach((subject, index) => {
            const y = 397 + index * 13;

            const label = this.scene.add.text(
                16, y,
                `${subject.shortName} - Day ${subject.examDay}`,
                {
                    fontSize: '11px',
                    color: '#354b35'
                }
            );

            const result = this.scene.add.text(
                284, y, 'Pending', {
                    fontSize: '11px',
                    color: '#687565'
                }
            ).setOrigin(1, 0);

            this.academicContent.add([
                label,
                result
            ]);

            this.examTexts[subject.id] = result;
        });
    }

    createSectionTitle(title, y) {
        const text = this.scene.add.text(
            16, y, title, {
                fontSize: '14px',
                fontFamily: 'Arial',
                fontStyle: 'bold',
                color: '#536b4c'
            }
        );

        this.academicContent.add(text);
    }

    createAcademicBar(name, y, color) {
        const label = this.scene.add.text(
            16, y, name, {
                fontSize: '11px',
                color: '#354b35'
            }
        );

        const valueText = this.scene.add.text(
            284, y, '0%', {
                fontSize: '11px',
                color: '#354b35'
            }
        ).setOrigin(1, 0);

        const background = this.scene.add.rectangle(
            16, y + 15, 268, 7, 0xe4e1d8
        ).setOrigin(0);

        const fill = this.scene.add.rectangle(
            16, y + 15, 268, 7, color
        ).setOrigin(0);

        this.academicContent.add([
            label,
            valueText,
            background,
            fill
        ]);

        return {
            label,
            fill,
            valueText
        };
    }

    updateAcademic(student) {
        SUBJECTS.forEach(subject => {
            const mastery =
                student.academic.getSubjectMastery(
                    subject.id
                );

            const bar = this.subjectBars[subject.id];

            bar.fill.setDisplaySize(
                268 * mastery / 100, 7
            );

            bar.valueText.setText(
                `${Math.round(mastery)}%`
            );
        });

        ASSIGNMENTS.forEach(config => {
            const assignment =
                student.academic.assignments[config.id];

            const bar =
                this.assignmentBars[config.id];

            bar.fill.setDisplaySize(
                268 * assignment.progress / 100, 7
            );

            bar.label.setText(
                `${config.name} (D${config.deadlineDay})`
            );

            if (assignment.submitted) {
                bar.valueText.setText(
                    assignment.late
                        ? 'Late: 70'
                        : 'Done: 100'
                );

                bar.valueText.setColor(
                    assignment.late
                        ? '#c77949'
                        : '#43834b'
                );

                bar.fill.setFillStyle(
                    assignment.late
                        ? 0xc77949
                        : 0x75a77a
                );

            } else {
                bar.valueText.setText(
                    `${Math.round(assignment.progress)}%`
                );

                bar.valueText.setColor('#354b35');
                bar.fill.setFillStyle(0x75a77a);
            }
        });

        SUBJECTS.forEach(subject => {
            const score =
                student.academic.examResults[subject.id];

            const text = this.examTexts[subject.id];

            if (score === null) {
                text.setText('Pending');
                text.setColor('#687565');
            } else {
                text.setText(`${score}/100`);

                text.setColor(
                    score >= 60
                        ? '#43834b'
                        : '#c77949'
                );
            }
        });
    }



    // -----------------------------
    // HMM TAB
    // -----------------------------

    createHMMContent() {

        this.hmmBars = {};

        this.hmmDetails =
            this.scene.add.container(0, 0);

        this.hmmContent.add(this.hmmDetails);

        const title = this.scene.add.text(
            16, 139, 'Mental Fatigue Estimation', {
                fontSize: '15px',
                fontStyle: 'bold',
                color: '#536b4c'
            }
        );

        const stateLabel = this.scene.add.text(
            16, 164, 'Most likely state:', {
                fontSize: '12px',
                color: '#687565'
            }
        );

        this.hmmStateText = this.scene.add.text(
            16, 181, 'Fresh', {
                fontSize: '20px',
                fontStyle: 'bold',
                color: '#9573bd'
            }
        );

        this.hmmDetails.add([
            title,
            stateLabel,
            this.hmmStateText
        ]);

        // Probability bars
        const colors = [
            0x75a77a,
            0xd9b65d,
            0xd98282
        ];

        FATIGUE_STATES.forEach((state, index) => {
            this.hmmBars[state] =
                this.createHMMBar(
                    state,
                    211 + index * 30,
                    colors[index]
                );
        });

        // Latest observation
        this.hmmObservationText =
            this.scene.add.text(
                16, 307, '', {
                    fontSize: '12px',
                    color: '#354b35'
                }
            );

        // Expected mental productivity
        this.hmmProductivityText =
            this.scene.add.text(
                16, 330, '', {
                    fontSize: '13px',
                    fontStyle: 'bold',
                    color: '#795b9b'
                }
            );

        this.hmmCountText =
            this.scene.add.text(
                16, 353, '', {
                    fontSize: '12px',
                    color: '#687565'
                }
            );

        const explanation = this.scene.add.text(
            16, 379,
            'Fatigue is estimated from observations ' +
            'and previous activities. ' +
            'The actual state is hidden.',
            {
                fontSize: '12px',
                color: '#687565',
                wordWrap: { width: 268 }
            }
        );

        this.hmmDetails.add([
            this.hmmObservationText,
            this.hmmProductivityText,
            this.hmmCountText,
            explanation
        ]);

        // Message for non-HMM agents
        this.hmmUnavailableText =
            this.scene.add.text(
                16, 160,
                'HMM estimation unavailable\n\n' +
                'This agent does not use a Hidden ' +
                'Markov Model to estimate mental fatigue.\n\n' +
                'Mental fatigue still affects its ' +
                'academic productivity.',
                {
                    fontSize: '14px',
                    color: '#687565',
                    wordWrap: { width: 268 }
                }
            );

        this.hmmContent.add(
            this.hmmUnavailableText
        );
    }

    createHMMBar(name, y, color) {

        const label = this.scene.add.text(
            16, y, name, {
                fontSize: '12px',
                color: '#354b35'
            }
        );

        const valueText = this.scene.add.text(
            284, y, '0%', {
                fontSize: '12px',
                color: '#354b35'
            }
        ).setOrigin(1, 0);

        const background = this.scene.add.rectangle(
            16, y + 16, 268, 8, 0xe4e1d8
        ).setOrigin(0);

        const fill = this.scene.add.rectangle(
            16, y + 16, 268, 8, color
        ).setOrigin(0);

        this.hmmDetails.add([
            label,
            valueText,
            background,
            fill
        ]);

        return {
            fill,
            valueText
        };
    }

    updateHMM(student) {

        const hasHMM = Boolean(student.hmm);

        this.hmmDetails.setVisible(hasHMM);

        this.hmmUnavailableText.setVisible(
            !hasHMM
        );

        if (!hasHMM) {
            return;
        }

        const belief = student.hmm.getBelief();

        const mostLikelyState =
            student.hmm.getMostLikelyState();

        const expectedProductivity =
            student.hmm.getExpectedProductivity();

        const stateColors = {
            Fresh: '#43834b',
            Tired: '#b08a36',
            Exhausted: '#c76565'
        };

        this.hmmStateText.setText(
            mostLikelyState
        );

        this.hmmStateText.setColor(
            stateColors[mostLikelyState]
        );

        // Update probability bars
        FATIGUE_STATES.forEach((state, index) => {

            const probability = belief[index];

            const bar = this.hmmBars[state];

            bar.fill.setDisplaySize(
                268 * probability,
                8
            );

            bar.valueText.setText(
                `${(probability * 100).toFixed(1)}%`
            );
        });

        const observation =
            student.lastFatigueObservation ||
            'No observation yet';

        this.hmmObservationText.setText(
            `Observation: ${observation}`
        );

        this.hmmProductivityText.setText(
            `Expected productivity: ${
                (expectedProductivity * 100).toFixed(1)
            }%`
        );

        this.hmmCountText.setText(
            `Observations received: ${
                student.hmm.observationCount
            }`
        );
    }


    // -----------------------------
    // PANEL ANIMATIONS
    // -----------------------------

    
    show(sprite) {
        const wasVisible = this.container.visible;

        // Stop any previous animation
        this.scene.tweens.killTweensOf(
            this.container
        );

        // Position the panel opposite the selected student
        const studentX = sprite.container.x;

        const panelX = studentX > 480 ? 15 : 645;
        const panelY = 90;

        this.selectedSprite = sprite;
        this.container.setVisible(true);

        // Immediately update student information
        this.update();

        if (!wasVisible) {
            // Cute pop-up animation
            this.container.setAlpha(0);
            this.container.setScale(0.92);
            this.container.setPosition(
                panelX + 10,
                panelY + 10
            );

            this.scene.tweens.add({
                targets: this.container,
                alpha: 1,
                scale: 1,
                x: panelX,
                y: panelY,
                duration: 300,
                ease: 'Back.easeOut'
            });

        } else {
            // Quick animation when switching students
            this.container.setPosition(
                panelX,
                panelY
            );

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
        this.scene.tweens.killTweensOf(
            this.container
        );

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

    // -----------------------------
    // LIVE PANEL UPDATES
    // -----------------------------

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
                    'Randomly selects activities and academic targets.'
            },
            rule: {
                name: 'Rule-based decision-making',
                description:
                    'Follows physical needs and deadline priorities.'
            },
            rational: {
                name: 'HMM-aware utility agent',
                description:
                    'Balances physical needs, academic urgency and estimated mental fatigue.'
            }
        };

        const strategy = strategies[student.agentType];

        this.strategyText.setText(strategy.name);

        this.descriptionText.setText(
            strategy.description
        );

        // Update physical attributes
        for (const key of Object.keys(this.bars)) {
            const value = Math.max(
                0, Math.min(100, student[key])
            );

            this.bars[key].fill.setDisplaySize(
                268 * value / 100, 10
            );

            this.bars[key].valueText.setText(
                `${Math.round(value)}/100`
            );
        }

        // Display current academic target
        let activityLabel = sprite.activityText.text;

        const target =
            sprite.pendingAction?.target ||
            student.academicTarget;

        if (target?.topic) {
            activityLabel += `: ${target.topic}`;

        } else if (target?.assignmentId) {
            const assignment = ASSIGNMENTS.find(
                item => item.id === target.assignmentId
            );

            if (assignment) {
                activityLabel += `: ${assignment.name}`;
            }
        }

        this.activityText.setText(
            `Activity: ${activityLabel}`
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

        // Update academic information
        this.updateAcademic(student);

        // Update mental fatigue estimation
        this.updateHMM(student);        
    }
}

