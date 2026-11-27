
import Phaser from 'phaser';

class CampusScene extends Phaser.Scene {
    constructor() {
        super('CampusScene');
    }

    create() {
        this.cameras.main.setBackgroundColor('#b5d29a');

        this.add.text(480, 250, 'UniLife AI', {
            fontSize: '48px',
            color: '#354b35',
            fontFamily: 'Arial',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        this.add.text(480, 310, 'The Road to Finals', {
            fontSize: '24px',
            color: '#354b35',
            fontFamily: 'Arial'
        }).setOrigin(0.5);
    }
}

const config = {
    type: Phaser.AUTO,
    width: 960,
    height: 600,
    parent: 'game-container',
    pixelArt: true,
    scene: [CampusScene]
};

const game = new Phaser.Game(config);
