
import {
    TILE_SIZE,
    COLS,
    ROWS,
    TILE,
    BUILDINGS
} from './CampusMap.js';

export const MAP_OFFSET_Y = 65;

export default class CampusRenderer {
    constructor(scene, campus) {
        this.scene = scene;
        this.campus = campus;

        this.drawGround();
        this.drawBuildings();
        this.drawDecorations();
    }

    drawGround() {
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                const tile = this.campus.grid[y][x];

                let color = (x + y) % 2 === 0
                    ? 0xa8c98a
                    : 0xa5c687;

                if (tile === TILE.PATH) {
                    color = 0xe1d2b0;
                }

                this.scene.add.rectangle(
                    x * TILE_SIZE,
                    y * TILE_SIZE + MAP_OFFSET_Y,
                    TILE_SIZE,
                    TILE_SIZE,
                    color
                ).setOrigin(0);
            }
        }
    }

    drawBuildings() {
        BUILDINGS.forEach(building => {
            if (building.id === 'park') {
                this.drawPark(building);
            } else {
                this.drawBuilding(building);
            }
        });
    }

    drawBuilding(building) {
        const x = building.x * TILE_SIZE;
        const y = building.y * TILE_SIZE + MAP_OFFSET_Y;
        const w = building.width * TILE_SIZE;
        const h = building.height * TILE_SIZE;

        // Shadow
        this.scene.add.rectangle(
            x + 5, y + 5, w, h, 0x526747, 0.25
        ).setOrigin(0);

        // Building walls
        this.scene.add.rectangle(
            x, y + 25, w, h - 25, 0xf3e5cd
        ).setOrigin(0).setStrokeStyle(2, 0x85765e);

        // Roof
        this.scene.add.rectangle(
            x - 4, y, w + 8, 35, building.color
        ).setOrigin(0).setStrokeStyle(2, 0x6c6958);

        // Roof details
        for (let i = 8; i < w; i += 16) {
            this.scene.add.rectangle(
                x + i, y + 4, 2, 26,
                0xffffff, 0.12
            ).setOrigin(0);
        }

        // Windows
        [20, w - 44].forEach(offset => {
            this.scene.add.rectangle(
                x + offset, y + 46,
                24, 24, 0xa4ccd7
            ).setOrigin(0).setStrokeStyle(3, 0x897e68);

            this.scene.add.rectangle(
                x + offset + 11, y + 46,
                2, 24, 0xf6ead4
            ).setOrigin(0);

            this.scene.add.rectangle(
                x + offset, y + 57,
                24, 2, 0xf6ead4
            ).setOrigin(0);
        });

        // Door aligned with the entrance tile
        const doorX =
            building.entrance.x * TILE_SIZE + 16;

        const entranceAbove =
            building.entrance.y < building.y;

        const doorY = entranceAbove
            ? y + 25
            : y + h - 30;

        this.scene.add.rectangle(
            doorX, doorY,
            24, 30, 0x806b52
        ).setOrigin(0.5, 0);

        // Building sign
        this.scene.add.text(
            x + w / 2,
            y + (entranceAbove ? h - 16 : 17),
            building.name,
            {
                fontSize: '16px',
                fontFamily: 'Arial',
                fontStyle: 'bold',
                color: entranceAbove ? '#263950' : '#ffffff'
            }
        ).setOrigin(0.5);
    }

    drawPark(building) {
        const x = building.x * TILE_SIZE;
        const y = building.y * TILE_SIZE + MAP_OFFSET_Y;
        const w = building.width * TILE_SIZE;
        const h = building.height * TILE_SIZE;

        this.scene.add.rectangle(
            x, y, w, h, 0x86b778
        ).setOrigin(0).setStrokeStyle(2, 0x6f9c63);

        // Pond
        this.scene.add.ellipse(
            x + w / 2, y + 55,
            80, 40, 0x88c5d4
        ).setStrokeStyle(4, 0xc4e1dd);

        this.drawTree(x + 25, y + 60);
        this.drawTree(x + w - 25, y + 60);

        this.scene.add.text(
            x + w / 2, y + 37, 'Park',
            {
                fontSize: '16px',
                fontFamily: 'Arial',
                fontStyle: 'bold',
                color: '#263950'
            }
        ).setOrigin(0.5);
    }

    drawTree(x, y) {
        // Tree shadow
        this.scene.add.ellipse(
            x, y + 13, 32, 12, 0x526747, 0.2
        );

        // Trunk
        this.scene.add.rectangle(
            x, y + 5, 8, 20, 0x8d7352
        );

        // Leaves
        this.scene.add.rectangle(
            x, y - 8, 30, 26, 0x5d985c
        );

        this.scene.add.rectangle(
            x - 3, y - 14, 20, 20, 0x79ad68
        );

        this.scene.add.rectangle(
            x - 8, y - 19, 10, 8, 0x91bd79
        );
    }

    drawDecorations() {
        const trees = [
            [1, 2], [9, 2], [20, 2], [29, 2],
            [1, 7], [8, 7], [21, 7], [28, 7],
            [1, 12], [9, 12], [20, 12], [29, 12]
        ];

        trees.forEach(([x, y]) => {
            const position = this.campus.tileToPixel(x, y);

            this.drawTree(
                position.x,
                position.y + MAP_OFFSET_Y
            );
        });

        // Central fountain
        this.scene.add.ellipse(
            480, 305, 100, 65, 0xc9bca2
        );

        this.scene.add.ellipse(
            480, 305, 80, 45, 0x88c5d4
        );

        this.scene.add.ellipse(
            480, 305, 22, 22, 0xd9e9e8
        );
    }
}
