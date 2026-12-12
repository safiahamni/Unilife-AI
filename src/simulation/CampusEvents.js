import { BUILDINGS, TILE } from '../world/CampusMap.js';

const time = c => (c.day-1)*96+c.hour*4+Math.floor(c.minute/15);
const same = (a,b) => a.x===b.x && a.y===b.y;
const entrances = BUILDINGS.map(b=>b.entrance);

// Draw the entire external script before any agent acts. Only current notices
// reach the public calendar. Manual events never advance this stream.
function schedule(random) {
    const hour = () => 4*(8+Math.floor(random()*8));
    const start = 96+hour();
    return new Map([
        [start,{type:'surprise',subjectId:['ai','cn','dv'][Math.floor(random()*3)],deadlineDay:6}],
        [start+16,{type:'extension',id:'surprise',deadlineDay:8}],
        [288+hour(),{type:'exam',id:'ai',examDay:10}],
        [384+hour(),{type:'block',x:[4,14,25][Math.floor(random()*3)],y:7,duration:96}]
    ]);
}

export default class CampusEvents {
    #script;
    constructor(engine,mode,random) {
        this.engine = engine;
        this.mode = mode;
        this.history = [];
        this.block = null;
        this.#script = mode==='auto' ? schedule(random) : new Map();
    }
    get active() {
        const {clock,calendar} = this.engine;
        if (clock.finished) return [];
        return this.history.filter(r=>{
            if (r.outcome!=='applied') return false;
            if (r.type==='block') return this.block===r;
            if (r.type==='exam') return time(clock)<(r.examDay-1)*96+40;
            return clock.day<=calendar.assignments.find(a=>a.id===r.id).deadlineDay;
        });
    }
    update() {
        const now = time(this.engine.clock);
        if (this.block && this.block.until<=now) {
            const {x,y} = this.block;
            this.engine.campus.grid[y][x] = TILE.PATH;
            this.engine.campus.revision++;
            this.block = null;
            this.history.push({type:'block',x,y,time:now,outcome:'restored'});
        }
        const request = this.#script.get(now);
        if (request) this.trigger(request);
    }
    trigger(request) {
        const {calendar,clock,students} = this.engine;
        const {type,id,subjectId,deadlineDay,examDay} = request ?? {};
        const now = time(clock);
        const record = (outcome,details) => {
            const row = {type,time:now,outcome,...details};
            this.history.push(row);
            return structuredClone(row);
        };
        const reject = reason=>record('rejected',{id,reason});
        if (this.mode==='off' || clock.finished) return reject('inactive');
        const future = day=>Number.isInteger(day) && day>clock.day && day<=clock.maxDays;
        const {assignments,subjects} = calendar;
        if (type==='surprise') {
            if (!future(deadlineDay) || !subjects.some(s=>s.id===subjectId) ||
                assignments.some(a=>a.id==='surprise')) return reject('invalid or duplicate assignment');
            const config = {id:'surprise',subjectId,name:'Surprise Assignment',deadlineDay,requiredProgress:100};
            assignments.push(config);
            for (const s of students) s.academic.assignments.surprise =
                {progress:0,completed:false,submitted:false,late:false};
            return record('applied',config);
        }
        if (type==='extension') {
            const a = assignments.find(item=>item.id===id);
            if (!a || !future(deadlineDay) || deadlineDay<=a.deadlineDay || a.deadlineDay<clock.day ||
                students.every(s=>s.academic.assignments[id].completed)) return reject('ineligible extension');
            const previous = a.deadlineDay;
            a.deadlineDay = deadlineDay;
            return record('applied',{id,previous,deadlineDay});
        }
        if (type==='exam') {
            const subject = subjects.find(s=>s.id===id);
            if (!subject || !future(examDay) || examDay>=subject.examDay ||
                subjects.some(s=>s.examDay===examDay) ||
                students.some(s=>s.academic.examResults[id]!==null)) return reject('ineligible exam');
            const previous = subject.examDay;
            subject.examDay = examDay;
            return record('applied',{id,previous,examDay});
        }
        if (type==='block') {
            const {x,y,duration} = request;
            if (this.block || ![x,y,duration].every(Number.isInteger) || duration<1 ||
                now+duration>=clock.maxDays*96 || !this.engine.campus.isWalkable(x,y) ||
                entrances.some(p=>same(p,request))) return reject('invalid closure');
            const routes = this.closeTile({x,y});
            if (!routes) return reject('would disconnect campus');
            const result = record('applied',{x,y,until:now+duration,routes});
            this.block = this.history.at(-1);
            return result;
        }
        return reject('unknown event');
    }
    closeTile(tile) {
        const {campus,astar,movements,students} = this.engine;
        campus.grid[tile.y][tile.x] = TILE.GRASS;
        const reachable = point=>astar.findPath(point,entrances[0]).length>0;
        const points = movements.map(m=>({x:m.tileX,y:m.tileY}));
        // An occupant already crossing the closed tile can exit along its
        // remaining path. New routes cannot enter it.
        if (![...entrances,...points].every(p=>same(p,tile) || reachable(p)) ||
            movements.some((m,i)=>same(points[i],tile) && (!m.isMoving || !reachable(m.path[0])))) {
            campus.grid[tile.y][tile.x] = TILE.PATH;
            return null;
        }
        campus.revision++;
        const routes = [];
        movements.forEach((m,i)=>{
            if (!m.pendingAction || !m.path.some(p=>same(p,tile))) return;
            const goal = campus.getBuilding(m.pendingAction.destination).entrance;
            const path = astar.findPath(points[i],goal);
            routes.push({agent:students[i].agentType,from:points[i],goal,before:m.path.length,after:path.length-1});
            m.setPath(path);
        });
        return routes;
    }
}
