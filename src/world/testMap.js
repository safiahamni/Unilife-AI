
import CampusMap from './CampusMap.js';

const campus = new CampusMap();

console.log('Map rows:', campus.grid.length);
console.log('Map columns:', campus.grid[0].length);

console.log(
    'Library entrance:',
    campus.getBuilding('library').entrance
);

console.log(
    'Path is walkable:',
    campus.isWalkable(4, 5)
);

console.log(
    'Building is walkable:',
    campus.isWalkable(3, 2)
);

console.log(
    'Grass is walkable:',
    campus.isWalkable(0, 0)
);

console.log(
    'Outside map is walkable:',
    campus.isWalkable(-1, 0)
);

console.log('\nCampus grid:');

campus.grid.forEach(row => {
    console.log(row.join(' '));
});
