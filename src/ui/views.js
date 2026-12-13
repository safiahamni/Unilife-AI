export const strategies = {
    rational:['Original Rational','Scores activities by current needs and deadlines.'],
    rational_ml:['ML-assisted Rational','Uses a decision tree to flag risky assignments.'],
    rational_heuristic:['Completion Heuristic','Prioritizes nearly finished work due soon.'],
    rational_mdp:['Original MDP','Plans three activities ahead using future rewards.'],
    rational_balanced:['Balanced MDP','Plans ahead while balancing subjects and wellbeing.'],
    rational_expectimax:['Expectimax + MDP','Weighs possible outcomes before planning ahead.']
};
export const names = ['Random','Rule-based','Rational'];
export const colors = ['#b65b32','#227897','#7751ac'];
export const fmt = v=>typeof v==='number'?String(+v.toFixed(2)):v;
const row = (label,value)=>`<div class="row"><span>${label}</span><b>${value}</b></div>`;
const meter = (label,value,max=100,color='#379c86')=>`${row(label,fmt(value))}<progress style="--tone:${color}" value="${value}" max="${max}"></progress>`;
export const title = policy=>strategies[policy][0];
export const warning = 'Model A estimates legacy Rational deadline risk. Sleep debt and events may affect calibration. New assignments and workloads over three are outside its scope.';
export function setup() {
    return `<section class="setup box">
    <div class="hero"><h1>UniLife <em>AI</em> <span>— The Road to Finals</span></h1>
    <p>Three autonomous students. One 14-day semester.<br>See how each strategy handles life on campus.</p></div>
    <form id="setup">
    <section><h2>Rational strategy</h2>
    <div class="choices">${Object.entries(strategies).map(([id,[name,desc]])=>
        `<label><input type="radio" name="policy" value="${id}" ${id==='rational_balanced'?'checked':''}>
        <span><b>${name}</b> ${id==='rational_balanced'?'<small>Recommended</small>':''}<span>${desc}</span></span></label>`).join('')}</div>
    </section><section class="settings"><h2>Semester setup</h2>
    <label for="seed">Simulation seed</label><div class="flex"><input id="seed" name="seed" required type="number" value="42" min="0" max="4294967295" step="1"><button type="button" id="shuffle" title="Generate a random seed">⤨ Random</button></div>
    <label class="switch"><input name="auto" type="checkbox" checked>Automatic events</label>
    <p>Manual events are always available while the semester is running.</p>
    <label id="riskOption"><input name="risk" type="checkbox"> Model A risk · experimental</label>
    <p id="warning" hidden>${warning}</p>
    <button class="primary" type="submit">Start Simulation &nbsp; ▶</button><div role="alert" id="error"></div>
    </section></form></section>`;
}

export const chips = ()=>names.map((n,i)=>`<button data-student="${i}" style="--tone:${colors[i]}"><i></i>${n}</button>`).join('');
export function live(config) {
    return `<div class="toolbar box"><b id="clock"></b><span>${title(config.policy)} · Seed ${config.seed}</span>
    <div class="flex"><button id="pause">Ⅱ Pause</button>${[1,2,5].map(n=>`<button data-speed="${n}">${n}x</button>`).join('')}<button id="reset">↻ Restart</button></div></div>
    <div class="layout"><section><div id="campus" class="box"></div>
    <div class="notice" role="status" id="notice"></div>
    <section class="box pad"><div class="row"><h2>Campus events</h2><b>${config.events==='auto'?'Automatic + manual':'Manual only'}</b></div>
    <form id="events" class="flex">
    <select aria-label="Event type" id="type"><option value="surprise">Surprise Assignment</option><option value="exam">Examination Rescheduled</option><option value="extension">Deadline Extension</option><option value="block">Blocked Campus Path</option></select>
    <select id="target" aria-label="Event target"></select><label id="dayLabel">Day <input aria-label="Event day" type="number" id="day" min="1" max="14" required></label>
    <button class="primary">Trigger event</button></form>
    <details><summary>Event history <span id="count"></span></summary><div id="history"></div></details>
    <details open><summary>Academic calendar</summary><div id="calendar"></div></details></section>
    </section><aside class="box"><nav>${chips()}</nav>
    <div class="tabs"><button data-tab="stats">Student</button><button data-tab="ai">Decision</button><button data-tab="log">AI log</button></div>
    <div id="inspect"></div></aside></div>`;
}

export function eventText(h) {
    const type = {surprise:'Surprise assignment',extension:'Deadline extension',exam:'Exam change',block:'Path closure'}[h.type];
    if (h.outcome==='rejected') return type+' declined · '+h.reason;
    if (h.type==='surprise') return 'New '+h.subjectId.toUpperCase()+' assignment due day '+h.deadlineDay;
    if (h.type==='block') {
        const path = `Path (${h.x}, ${h.y})`;
        if(h.outcome==='restored') return path+' reopened';
        const changes = h.routes.map(r=>`${r.agent} ${r.before} → ${r.after} tiles`);
        return path+' closed until '+eventTime(h.until)+(changes.length?' · Replanned '+changes.join(', '):'');
    }
    return type+' · '+h.id.replace('_',' ').toUpperCase()+' · day '+h.previous+' → '+(h.examDay??h.deadlineDay);
}
export function history(rows) {
    return rows.slice().reverse().map(h=>row(eventTime(h.time),eventText(h))).join('') || 'No events yet.';
}
function eventTime(t) {
    const two=n=>String(n).padStart(2,'0');
    return 'D'+(1+Math.floor(t/96))+' '+two(Math.floor(t%96/4))+':'+two(t%4*15);
}
export function calendar(c) {
    return `<div class="columns"><div>${c.assignments.map(a=>row(a.name,'Day '+a.deadlineDay)).join('')}</div><div>${c.subjects.map(s=>row(s.shortName+' exam','Day '+s.examDay+' · 10:00')).join('')}</div></div>`;
}
const icon = {Study:'📖',Assignment:'✎',Eat:'🍴',Sleep:'☾',Nap:'☁',Relax:'♧',Exercise:'⚡',Idle:'⌛'};
const target = a=>a.target?.topic || a.target?.assignmentId?.replace('_',' ') || a.destination;
const label = a=>a.activity+' · '+target(a);

export function decision(e) {
    const d = e.lastActions.rational;
    if (!d) return;
    const p = d.plan;
    const planned = p?.states!==undefined;
    const scores = planned ? Object.entries(p.scores) :
        (p?.scores ?? d.scores).map(r=>[label(r.action),r.adjustedScore??r.score]);
    scores.sort((a,b)=>b[1]-a[1]);
    const lead = scores.length>1 ? scores[0][1]-scores[1][1] : null;
    const basis = planned ? 'Three-activity expected return' :
        p ? (p.changed?'Bonus changed the top choice':'Original choice retained') : 'Current utility';
    const reason = lead===null ? basis : basis+' · '+(lead===0?'tie resolved by candidate order':
        (lead<0.01?'<0.01':fmt(lead))+' ahead of '+scores[1][0]);
    return {time:'D'+d.day+' '+d.time,choice:label(d.action),scores,reason};
}
export function entry(d,compact=false) {
    if(!d) return 'Waiting for the first decision…';
    return `<article><b>${d.time} · ${d.choice}</b><p>${d.reason}</p>${(compact?d.scores.slice(0,2):d.scores).map(([a,v])=>row(a,fmt(v))).join('')}</article>`;
}
export function inspect(e,i,tab,log,config) {
    if (tab==='log') return '<h3>Rational · last 20 decisions</h3>'+log.map(d=>entry(d,true)).join('');
    const s=e.students[i], m=e.movements[i], d=e.lastActions[s.agentType];
    const action=m.pendingAction;
    const activity=action?'Walking to '+action.destination:(icon[s.currentActivity]+' '+s.currentActivity);
    const dest=action?.destination??d?.action.destination;
    let html=`<h2 style="color:${colors[i]}">${names[i]}</h2><b>${activity}</b> · ${dest??'On campus'}`;
    if(i===2) html+='<p>'+title(config.policy)+'</p>';
    if(tab==='ai') {
        if(i!==2) return html+'<h3>Latest choice</h3>'+(d?label(d.action)+'<p>'+d.basis+'</p>':'Waiting…');
        const p=d?.plan;
        html+='<h3>'+(p?.states!==undefined?'Expected returns':'Activity utility')+'</h3>'+entry(log[0]);
        if(p?.states!==undefined) html+=row('MDP states evaluated',p.states);
        if(config.modelVersion) {
            html+='<h3>Model A · last decision</h3><p>'+warning+'</p>';
            const risks=p?.scores?.filter?.(x=>x.risk);
            html+=risks?.length ? risks.map(r=>row(target(r.action),fmt(100*r.risk.probability)+'% · +'+fmt(r.bonus))).join('') :
                p?.risk!=null ? row('Highest eligible risk',fmt(100*p.risk)+'%') : 'No eligible prediction';
        }
        if(p?.branches) {
            const outcomes=p.branches[p.action].slice().sort((a,b)=>b.p-a.p);
            html+='<h3>Selected action · chance outcomes</h3><p>Up to five most likely of '+outcomes.length+' outcomes. Continuation is the next two MDP steps.</p>'+
                outcomes.slice(0,5).map(r=>{
                    const evidence = r.observation==null?'outcome':['good focus','minor mistakes','poor focus'][r.observation];
                    const gain = p.action==='Assignment'?' · progress '+r.progress+'%':
                        p.action==='Study'?' · mastery '+r.mastery+'%':'';
                    return row(fmt(100*r.p)+'% · '+evidence+gain,'continuation '+fmt(r.continuation));
                }).join('');
        }
        return html;
    }
    html+='<h3>Physical condition</h3>'+['health','energy','stress','hunger'].map((k,j)=>
        meter(k[0].toUpperCase()+k.slice(1),s[k],100,['#329673','#3b87c1','#d07468','#d39a38'][j])).join('')+
        meter('Sleep debt · hours',s.sleepDebt,24,'#8667bd');
    if(s.hmm) html+='<h3>Estimated fatigue · HMM</h3><p>Beliefs from observations. Actual fatigue is hidden.</p>'+
        s.hmm.getBelief().map((v,j)=>meter(['Fresh %','Tired %','Exhausted %'][j],100*v)).join('')+
        row('Expected mental productivity',fmt(s.hmm.getExpectedProductivity()*100)+'%');
    html+='<h3>Subject mastery</h3>'+e.calendar.subjects.map(t=>meter(t.shortName+' · exam '+(s.academic.examResults[t.id]??'day '+t.examDay),s.academic.getSubjectMastery(t.id))).join('');
    return html+'<h3>Assignments</h3>'+e.calendar.assignments.map(a=>{
        const r=s.academic.assignments[a.id];
        return meter(a.name+' · '+(r.submitted?(r.late?'late':'on time'):'day '+a.deadlineDay),r.progress);
    }).join('');
}

export function dashboard(result) {
    const {students,config,calendar:c}=result;
    const series = (k,name)=>`<section class="box pad"><h2>${name}</h2>${students.map((s,i)=>meter(names[i],s[k],100,colors[i])).join('')}</section>`;
    const line = (name,f)=>`<tr><td>${name}</td>${students.map(s=>'<td>'+fmt(f(s))+'</td>').join('')}</tr>`;
    const group = (name,keys)=>`<tr><th colspan="4">${name}</th></tr>`+Object.entries(keys).map(([key,label])=>line(label,s=>s[key])).join('');
    return `<section class="results"><div class="toolbar"><h1>Semester report</h1><div class="flex"><button id="export">Export JSON</button><button class="primary" id="reset">Run another simulation</button></div></div>
    <p>One 14-day run · Seed ${config.seed} · ${title(config.policy)} · ${config.events==='auto'?'Automatic + manual events':'Manual events only'}. Earlier matched experiments used multiple seeds.</p>
    <div class="columns">${series('index','Academic index')}${series('wellbeing','Physical wellbeing')}</div>
    <section class="box pad"><p>Academic index averages assignment and exam scores equally. Wellbeing averages health, energy, inverse stress and inverse hunger.</p>
    <table><thead><tr><th>Measure</th>${names.map((n,i)=>'<th style="color:'+colors[i]+'">'+n+'</th>').join('')}</tr></thead><tbody>
    ${group('Academics',{completed:'Completed',onTime:'On time',late:'Late',missing:'Missing',assignment:'Mean assignment score'})}
    ${c.assignments.map((a,j)=>line(a.name,s=>s.assignments[j].score+' · '+s.assignments[j].status)).join('')}
    ${c.subjects.map(t=>line(t.shortName+' exam',s=>s.exams[t.id])).join('')}
    ${line('Mean examination score',s=>s.exam)}
    ${group('Tick averages & recovery',{health:'Health',energy:'Energy',stress:'Stress',hunger:'Hunger',sleepDebt:'Sleep debt (h)',exhaustion:'Actual exhaustion exposure (%) · evaluation only'})}
    ${group('Activity hours',{})}
    ${Object.keys(students[0].hours).map(k=>line(k==='Idle'?'Travel and idle':k,s=>s.hours[k])).join('')}
    ${group('Campus events',{replans:'Routes replanned'})}
    </tbody></table><h2>Event history</h2>${history(result.history)}</section></section>`;
}
