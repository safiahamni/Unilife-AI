import Phaser from 'phaser';
import SimulationEngine from './simulation/SimulationEngine.js';
import { createStreams } from './simulation/RandomStreams.js';
import { selectPolicy } from './simulation/selectPolicy.js';
import { Performance } from './simulation/Performance.js';
import CampusRenderer,{MAP_OFFSET_Y} from './world/CampusRenderer.js';
import StudentSprite from './world/StudentSprite.js';
import { browserModel } from './ui/browserModel.js';
import * as view from './ui/views.js';
import './ui/style.css';

const $ = id=>document.getElementById(id);
const app = $('app');
$('help').onclick=()=>$('guide').showModal();
const TICK_MS=300;

function setup() {
    app.innerHTML=view.setup();
    const form=$('setup'), f=form.elements;
    $('shuffle').onclick=()=>f.seed.value=crypto.getRandomValues(new Uint32Array(1))[0];
    form.onchange=()=>{
        const advanced=['rational_balanced','rational_expectimax'].includes(f.policy.value);
        $('riskOption').hidden=!advanced;
        if(!advanced) f.risk.checked=false;
        $('warning').hidden=!f.risk.checked && f.policy.value!=='rational_ml';
    };
    form.onsubmit=event=>{
        event.preventDefault();
        const config={seed:f.seed.valueAsNumber,policy:f.policy.value,events:f.auto.checked?'auto':'manual',useRisk:f.risk.checked};
        const needsModel=config.useRisk || config.policy==='rational_ml';
        let modelA;
        try { if(needsModel) modelA=browserModel(); }
        catch(err) { $('error').textContent='Model verification failed. '+err.message; return; }
        config.modelVersion=modelA?.version;
        app.innerHTML=view.live(config);
        window.scrollTo(0,0);
        const game=new Phaser.Game({type:Phaser.CANVAS,width:960,height:480,parent:'campus',
            pixelArt:true,banner:false,scene:[new CampusScene(config,modelA)]});
        $('reset').onclick=()=>{game.destroy(true);setup();};
    };
}

class CampusScene extends Phaser.Scene {
    constructor(config,modelA) {
        super('Campus');
        this.settings=config;
        this.modelA=modelA;
        this.selected=2;
        this.tab='stats';
        this.log=[];
        this.elapsed=0;
        this.notices=0;
    }
    create() {
        const config=this.settings;
        this.cameras.main.setScroll(0,MAP_OFFSET_Y);
        const e=this.engine=new SimulationEngine({environment:'campus',events:config.events,
            streams:createStreams(config.seed),
            createMovement:(s,c,x,y)=>new StudentSprite(this,s,c,x,y)});
        selectPolicy(e,config.policy,{modelA:this.modelA,options:config.useRisk?{useRisk:true}:{maxBonus:4}});
        this.metrics=new Performance(e);
        new CampusRenderer(this,e.campus);
        this.light=this.add.rectangle(480,305,960,480,0x24365e).setDepth(5);
        this.barrier=this.add.text(0,0,'✕',{backgroundColor:'#bf3926',fontSize:'25px',
            color:'#ffffff',padding:{x:6,y:2}}).setOrigin(0.5).setDepth(25).setVisible(false);
        e.movements.forEach((m,i)=>{
            m.nameText.setBackgroundColor(view.colors[i]);
            m.container.on('pointerdown',()=>this.select(i));
        });
        this.bindControls();
        this.refresh();
    }
    select(i) {
        this.selected=i;
        this.tab='stats';
        $('inspect').scrollTop=0;
        this.panel();
    }
    bindControls() {
        const e=this.engine,c=e.clock;
        $('pause').onclick=()=>{
            c.togglePause();
            $('pause').textContent=c.paused?'▶ Resume':'Ⅱ Pause';
            this.refresh();
        };
        app.querySelectorAll('[data-speed]').forEach(b=>b.onclick=()=>{
            c.setSpeed(Number(b.dataset.speed));
            this.refresh();
        });
        app.querySelectorAll('[data-student]').forEach(b=>b.onclick=()=>this.select(Number(b.dataset.student)));
        app.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
            this.tab=b.dataset.tab;
            if(this.tab==='log') this.selected=2;
            $('inspect').scrollTop=0;
            this.panel();
        });
        $('type').onchange=()=>this.targets();
        $('target').onchange=()=>this.defaultDay();
        $('events').onsubmit=ev=>{
            ev.preventDefault();
            if(c.finished) return;
            const type=$('type').value,id=$('target').value,day=$('day').valueAsNumber;
            const request={
                exam:{id,examDay:day},extension:{id,deadlineDay:day},
                surprise:{subjectId:id,deadlineDay:day},
                block:{x:Number(id),y:Number($('target').selectedOptions[0].dataset.y),duration:96}
            }[type];
            e.triggerEvent({type,...request});
            this.refresh();
        };
        this.targets();
    }
    targets() {
        const {subjects,assignments}=this.engine.calendar;
        const type=$('type').value,select=$('target'),old=select.value;
        const options=type==='block'?[[4,'West · 24 h',7],[14,'Central · 24 h',7],
            [25,'East · 24 h',7],[6,'Library walk · 24 h',5]]:
            type==='extension'?assignments.map(a=>[a.id,a.name]):subjects.map(s=>[s.id,s.shortName]);
        select.replaceChildren(...options.map(([id,name,y])=>{
            const option = new Option(name,id);
            if (y!==undefined) option.dataset.y=y;
            return option;
        }));
        if(options.some(([id])=>String(id)===old)) select.value=old;
        $('dayLabel').hidden=$('day').disabled=type==='block';
        this.defaultDay();
    }
    defaultDay() {
        const {calendar,clock}=this.engine,id=$('target').value;
        const type=$('type').value;
        $('day').value=type==='exam'?calendar.subjects.find(s=>s.id===id).examDay-1:
            type==='extension'?Math.min(14,calendar.assignments.find(a=>a.id===id).deadlineDay+1):
                Math.min(14,clock.day+4);
    }
    panel() {
        app.querySelectorAll('[data-student]').forEach(b=>b.classList.toggle('chosen',Number(b.dataset.student)===this.selected));
        app.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('chosen',b.dataset.tab===this.tab));
        const panel=$('inspect'),top=panel.scrollTop;
        panel.innerHTML=view.inspect(this.engine,this.selected,this.tab,this.log,this.settings);
        panel.scrollTop=top;
    }
    refresh() {
        const e=this.engine,c=e.clock,{history,block}=e.events;
        if(this.lastDay!==c.day && document.activeElement!==$('day')) this.defaultDay();
        this.lastDay=c.day;
        $('clock').textContent=`Day ${c.day}/14 · ${c.getTime()} · ${c.getPeriod()}`;
        app.querySelectorAll('[data-speed]').forEach(b=>b.classList.toggle('chosen',Number(b.dataset.speed)===c.speed));
        const night=c.getPeriod()==='Night';
        this.light.setFillStyle(night?0x24365e:0xe6a45c,night?0.48:c.getPeriod()==='Day'?0:0.2);
        this.barrier.setVisible(!!block);
        if(block) this.barrier.setPosition(block.x*32+16,block.y*32+16+MAP_OFFSET_Y);
        if(history.length!==this.notices || !$('calendar').innerHTML) {
            this.notices=history.length;
            $('notice').textContent=history.length?view.eventText(history.at(-1)):'Select a student on the map to inspect their decisions.';
            $('history').innerHTML=view.history(history);
            $('count').textContent='('+history.length+')';
            $('calendar').innerHTML=view.calendar(e.calendar);
            if(history.at(-1)?.outcome==='applied') this.targets();
        }
        this.panel();
    }
    step() {
        const e=this.engine;
        const last=e.lastActions.rational;
        const starts=e.movements.map(m=>({x:m.container.x,y:m.container.y}));
        e.movements.forEach(m=>m.frames=[]);
        if(!this.metrics.step()) return;
        if(last!==e.lastActions.rational) {
            this.log.unshift(view.decision(e));
            this.log.length=Math.min(20,this.log.length);
        }
        e.movements.forEach((m,i)=>{
            const group=e.movements.filter(o=>o.tileX===m.tileX && o.tileY===m.tileY);
            const pos=e.campus.tileToPixel(m.tileX,m.tileY);
            const end={x:pos.x+(group.indexOf(m)-(group.length-1)/2)*74,y:pos.y+MAP_OFFSET_Y};
            m.frames=[starts[i],...m.frames.slice(0,-1),end];
            m.container.setPosition(starts[i].x,starts[i].y);
            m.update();
        });
        if(e.clock.finished) this.finish();
        else this.refresh();
    }
    update(_,delta) {
        const c=this.engine.clock;
        if(c.paused || c.finished || $('guide').open) return;
        this.elapsed+=delta*c.speed;
        while(this.elapsed>=TICK_MS && !c.finished) {
            this.elapsed-=TICK_MS;
            this.step();
        }
        for(const m of this.engine.movements) {
            const path=m.frames;
            if(!path?.length) continue;
            const t=this.elapsed/TICK_MS*(path.length-1),j=Math.floor(t),a=path[j],b=path[j+1];
            const bob=path.length>2?Math.sin(t*Math.PI)*2:0;
            m.container.setPosition(a.x+(b.x-a.x)*(t-j),a.y+(b.y-a.y)*(t-j)+bob);
        }
    }
    finish() {
        const result={config:this.settings,...this.metrics.results()};
        this.game.destroy(true);
        app.innerHTML=view.dashboard(result);
        window.scrollTo(0,0);
        $('reset').onclick=()=>{setup();window.scrollTo(0,0);};
        $('export').onclick=()=>{
            const a=document.createElement('a');
            a.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
            a.download='unilife-'+result.config.seed+'.json';
            a.click();
            setTimeout(()=>URL.revokeObjectURL(a.href),1000);
        };
    }
}
setup();
