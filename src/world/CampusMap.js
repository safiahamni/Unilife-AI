
export const TILE_SIZE = 32;
export const COLS = 30;
export const ROWS = 15;

// Tile types
export const TILE = {
    GRASS: 0,
    PATH: 1,
    BUILDING: 2
};

// Campus building definitions
export const BUILDINGS = [
    {
        id: 'library',
        name: 'Library',
        x: 2,
        y: 1,
        width: 5,
        height: 3,
        entrance: { x: 4, y: 4 },
        color: 0xa77f65,
        activities: ['Study', 'Assignment']
    },
    {
        id: 'lecture',
        name: 'Lecture Hall',
        x: 12,
        y: 1,
        width: 6,
        height: 3,
        entrance: { x: 14, y: 4 },
        color: 0x748caa,
        activities: ['Lecture', 'Exam']
    },
    {
        id: 'cafeteria',
        name: 'Cafeteria',
        x: 23,
        y: 1,
        width: 5,
        height: 3,
        entrance: { x: 25, y: 4 },
        color: 0xca9361,
        activities: ['Eat']
    },
    {
        id: 'dorm',
        name: 'Dormitory',
        x: 2,
        y: 11,
        width: 5,
        height: 3,
        entrance: { x: 4, y: 10 },
        color: 0xa77c99,
        activities: [
            'Sleep', 'Nap', 'Study', 'Assignment'
        ]
    },
    {
        id: 'park',
        name: 'Park',
        x: 12,
        y: 11,
        width: 6,
        height: 3,
        entrance: { x: 14, y: 10 },
        color: 0x86b778,
        activities: ['Relax']
    },
    {
        id: 'gym',
        name: 'Gym',
        x: 23,
        y: 11,
        width: 5,
        height: 3,
        entrance: { x: 25, y: 10 },
        color: 0x668c83,
        activities: ['Exercise']
    }
];

export default class CampusMap {
    constructor() {
        // Initialize every tile as grass
        this.grid = Array.from(
            { length: ROWS },
            () => Array(COLS).fill(TILE.GRASS)
        );

        this.createPaths();
        this.placeBuildings();
    }

    createPaths() {
        // Horizontal pathways
        for (let x = 4; x <= 25; x++) {
            this.grid[5][x] = TILE.PATH;
            this.grid[9][x] = TILE.PATH;
        }

        // Vertical connecting pathways
        for (const x of [4, 14, 25]) {
            for (let y = 4; y <= 10; y++) {
                this.grid[y][x] = TILE.PATH;
            }
        }
    }

    placeBuildings() {
        BUILDINGS.forEach(building => {
            for (
                let y = building.y;
                y < building.y + building.height;
                y++
            ) {
                for (
                    let x = building.x;
                    x < building.x + building.width;
                    x++
                ) {
                    this.grid[y][x] = TILE.BUILDING;
                }
            }

            const entrance = building.entrance;

            this.grid[entrance.y][entrance.x] =
                TILE.PATH;
        });
    }

    isWalkable(x, y) {
        if (
            x < 0 || x >= COLS ||
            y < 0 || y >= ROWS
        ) {
            return false;
        }

        return this.grid[y][x] === TILE.PATH;
    }

    getBuilding(id) {
        return BUILDINGS.find(
            building => building.id === id
        );
    }

    tileToPixel(x, y) {
        return {
            x: x * TILE_SIZE + TILE_SIZE / 2,
            y: y * TILE_SIZE + TILE_SIZE / 2
        };
    }
}

