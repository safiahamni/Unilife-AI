
import CampusMap from '../world/CampusMap.js';
import AStar from './AStar.js';

const campus = new CampusMap();
const astar = new AStar(campus);

function testRoute(from, to) {
    const start = campus.getBuilding(from).entrance;
    const goal = campus.getBuilding(to).entrance;

    const path = astar.findPath(start, goal);

    console.log(`\n${from} -> ${to}`);
    console.log('Start:', start);
    console.log('Goal:', goal);
    console.log('Steps:', path.length - 1);
    console.log('Path:', path);

    const valid = path.length > 0 &&
        path.every((tile, index) => {
            if (!campus.isWalkable(tile.x, tile.y)) {
                return false;
            }

            if (index === 0) return true;

            const previous = path[index - 1];

            return Math.abs(tile.x - previous.x) +
                   Math.abs(tile.y - previous.y) === 1;
        });

    console.log('Valid path:', valid);
}

testRoute('library', 'cafeteria');
testRoute('dorm', 'gym');
testRoute('library', 'gym');
testRoute('lecture', 'park');

// Invalid destination test
const invalidPath = astar.findPath(
    { x: 4, y: 4 },
    { x: 0, y: 0 }
);

console.log('\nInvalid destination:', invalidPath);
