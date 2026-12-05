var Ue=[{key:"tune",id:0,enum:"P_TUNE",name:"Tune",unit:"UNIT_CENTS",min:-100,max:100,default:0,stepped:!1,section:"TUNE",slot:1,control:"knob",short:"TUNE",cc:3,log:!1,mid:0},{key:"lfo rate",id:1,enum:"P_LFO_RATE",name:"LFO Rate",unit:"UNIT_HERTZ",min:.1,max:30,default:3,stepped:!1,curve:"log",mid:3,section:"MODULATOR",slot:1,control:"fader",short:"LFO/CLK RATE",cc:9,log:!0},{key:"lfo wave",id:2,enum:"P_LFO_WAVE",name:"LFO Waveform",unit:"UNIT_LFO_WAVE",min:0,max:3,default:0,stepped:!0,section:"MODULATOR",slot:2,control:"selector",short:"WAVE FORM",cc:14,log:!1,mid:1.5,choices:["Triangle","Square","Random","Noise"]},{key:"vco mod",id:3,enum:"P_VCO_MOD",name:"VCO Mod",unit:"UNIT_PERCENT",min:0,max:1,default:0,stepped:!1,section:"VCO",slot:1,control:"fader",short:"MOD",cc:15,log:!1,mid:.5},{key:"range",id:4,enum:"P_RANGE",name:"Range",unit:"UNIT_RANGE",min:0,max:3,default:1,stepped:!0,section:"VCO",slot:2,control:"selector",short:"RANGE",cc:16,log:!1,mid:1.5,choices:["16'","8'","4'","2'"]},{key:"pulse width",id:5,enum:"P_PULSE_WIDTH",name:"Pulse Width",unit:"UNIT_PERCENT",min:0,max:1,default:0,stepped:!1,section:"VCO",slot:3,control:"fader",short:"PULSE WIDTH",cc:17,log:!1,mid:.5},{key:"pwm source",id:6,enum:"P_PWM_SOURCE",name:"PWM Source",unit:"UNIT_PWM",min:0,max:2,default:1,stepped:!0,section:"VCO",slot:4,control:"switch",short:"",cc:18,log:!1,mid:1,choices:["LFO","MAN","ENV"]},{key:"pulse",id:7,enum:"P_PULSE",name:"Pulse Level",unit:"UNIT_PERCENT",min:0,max:1,default:0,stepped:!1,section:"SOURCE MIXER",slot:1,control:"fader",short:"PULSE",cc:19,log:!1,mid:.5},{key:"saw",id:8,enum:"P_SAW",name:"Saw Level",unit:"UNIT_PERCENT",min:0,max:1,default:1,stepped:!1,section:"SOURCE MIXER",slot:2,control:"fader",short:"SAW",cc:20,log:!1,mid:.5},{key:"sub osc",id:9,enum:"P_SUB_OSC",name:"Sub Osc Level",unit:"UNIT_PERCENT",min:0,max:1,default:0,stepped:!1,section:"SOURCE MIXER",slot:3,control:"fader",short:"SUB OSC",cc:21,log:!1,mid:.5},{key:"sub wave",id:10,enum:"P_SUB_WAVE",name:"Sub Osc Waveform",unit:"UNIT_SUB",min:0,max:2,default:0,stepped:!0,section:"SOURCE MIXER",slot:4,control:"switch",short:"",cc:22,log:!1,mid:1,choices:["-1 oct","-2 oct","-2 oct pulse"]},{key:"noise",id:11,enum:"P_NOISE",name:"Noise Level",unit:"UNIT_PERCENT",min:0,max:1,default:0,stepped:!1,section:"SOURCE MIXER",slot:5,control:"fader",short:"NOISE",cc:23,log:!1,mid:.5},{key:"vcf freq",id:12,enum:"P_VCF_FREQ",name:"VCF Frequency",unit:"UNIT_HERTZ",min:20,max:2e4,default:2e3,stepped:!1,curve:"log",mid:400,section:"VCF",slot:1,control:"fader",short:"FREQ",cc:24,log:!0},{key:"vcf res",id:13,enum:"P_VCF_RES",name:"VCF Resonance",unit:"UNIT_PERCENT",min:0,max:1,default:.2,stepped:!1,section:"VCF",slot:2,control:"fader",short:"RES",cc:25,log:!1,mid:.5},{key:"vcf env",id:14,enum:"P_VCF_ENV",name:"VCF Env",unit:"UNIT_PERCENT",min:0,max:1,default:.4,stepped:!1,section:"VCF",slot:3,control:"fader",short:"ENV",cc:26,log:!1,mid:.5},{key:"vcf mod",id:15,enum:"P_VCF_MOD",name:"VCF Mod",unit:"UNIT_PERCENT",min:0,max:1,default:0,stepped:!1,section:"VCF",slot:4,control:"fader",short:"MOD",cc:27,log:!1,mid:.5},{key:"vcf kybd",id:16,enum:"P_VCF_KYBD",name:"VCF Keyboard",unit:"UNIT_PERCENT",min:0,max:1,default:.5,stepped:!1,section:"VCF",slot:5,control:"fader",short:"KYBD",cc:28,log:!1,mid:.5},{key:"vca mode",id:17,enum:"P_VCA_MODE",name:"VCA Mode",unit:"UNIT_VCA",min:0,max:1,default:0,stepped:!0,section:"VCA",slot:1,control:"switch",short:"",cc:29,log:!1,mid:.5,choices:["ENV","GATE"]},{key:"env trigger",id:18,enum:"P_ENV_TRIGGER",name:"Env Trigger",unit:"UNIT_TRIGGER",min:0,max:2,default:0,stepped:!0,section:"ENV",slot:1,control:"switch",short:"",cc:30,log:!1,mid:1,choices:["GATE+TRIG","GATE","LFO"]},{key:"attack",id:19,enum:"P_ATTACK",name:"Attack",unit:"UNIT_SECONDS",min:.0015,max:4,default:.005,stepped:!1,curve:"log",mid:.15,section:"ENV",slot:2,control:"fader",short:"A",cc:31,log:!0},{key:"decay",id:20,enum:"P_DECAY",name:"Decay",unit:"UNIT_SECONDS",min:.002,max:10,default:.4,stepped:!1,curve:"log",mid:.4,section:"ENV",slot:3,control:"fader",short:"D",cc:70,log:!0},{key:"sustain",id:21,enum:"P_SUSTAIN",name:"Sustain",unit:"UNIT_PERCENT",min:0,max:1,default:.5,stepped:!1,section:"ENV",slot:4,control:"fader",short:"S",cc:71,log:!1,mid:.5},{key:"release",id:22,enum:"P_RELEASE",name:"Release",unit:"UNIT_SECONDS",min:.002,max:10,default:.3,stepped:!1,curve:"log",mid:.4,section:"ENV",slot:5,control:"fader",short:"R",cc:72,log:!0},{key:"volume",id:23,enum:"P_VOLUME",name:"Volume",unit:"UNIT_PERCENT",min:0,max:1,default:.7,stepped:!1,mid:.5,section:"CONTROLLERS",slot:1,control:"knob",short:"VOLUME",cc:7,log:!1},{key:"portamento",id:24,enum:"P_PORTAMENTO",name:"Portamento",unit:"UNIT_SECONDS",min:.001,max:2,default:.05,stepped:!1,curve:"log",mid:.2,section:"CONTROLLERS",slot:2,control:"knob",short:"PORTAMENTO",cc:74,log:!0},{key:"portamento mode",id:25,enum:"P_PORTAMENTO_MODE",name:"Portamento Mode",unit:"UNIT_PORTAMENTO",min:0,max:2,default:1,stepped:!0,section:"CONTROLLERS",slot:3,control:"switch",short:"MODE",cc:75,log:!1,mid:1,choices:["AUTO","OFF","ON"]},{key:"bend vco",id:26,enum:"P_BEND_VCO",name:"Bender to VCO",unit:"UNIT_PERCENT",min:0,max:1,default:.2,stepped:!1,section:"BENDER",slot:1,control:"fader",short:"VCO",cc:76,log:!1,mid:.5},{key:"bend vcf",id:27,enum:"P_BEND_VCF",name:"Bender to VCF",unit:"UNIT_PERCENT",min:0,max:1,default:0,stepped:!1,section:"BENDER",slot:2,control:"fader",short:"VCF",cc:77,log:!1,mid:.5},{key:"lfo mod",id:28,enum:"P_LFO_MOD",name:"Bender LFO Mod",unit:"UNIT_PERCENT",min:0,max:1,default:.5,stepped:!1,section:"BENDER",slot:3,control:"fader",short:"LFO MOD",cc:78,log:!1,mid:.5},{key:"transpose",id:29,enum:"P_TRANSPOSE",name:"Transpose",unit:"UNIT_TRANSPOSE",min:0,max:2,default:1,stepped:!0,section:"BENDER",slot:4,control:"switch",short:"TRANS",cc:79,log:!1,mid:1,choices:["L","M","H"]},{key:"arpeggio",id:30,enum:"P_ARPEGGIO",name:"Arpeggio",unit:"UNIT_ARP",min:0,max:3,default:0,stepped:!0,section:"ARPEGGIO",slot:1,control:"button",short:"ARPEGGIO",cc:85,log:!1,mid:1.5,choices:["Off","Down","U&D","Up"]},{key:"hold",id:31,enum:"P_HOLD",name:"Hold",unit:"UNIT_ON_OFF",min:0,max:1,default:0,stepped:!0,section:"ARPEGGIO",slot:2,control:"button",short:"HOLD",cc:86,log:!1,mid:.5,choices:["Off","On"]}];var wt={UNIT_PERCENT:"%",UNIT_HERTZ:"Hz",UNIT_SECONDS:"s",UNIT_CENTS:"cents"};var Xe=i=>wt[i.unit]??"",je=new Map(Ue.filter(i=>i.choices).map(i=>[i.name,i.choices]));function $e(i,e,t,r=0){let s=je.get(i);if(s)return s[Math.min(Math.max(Math.trunc(t)||0,0),s.length-1)];if(e==="Hz")return t<10?t.toFixed(2)+" Hz":t<1e3?Math.round(t)+" Hz":(t/1e3).toFixed(2)+" kHz";if(e==="s")return t<1?Math.round(t*1e3)+" ms":t.toFixed(2)+" s";if(e==="%"){let l=Math.round(t*1e4)/100;return(r<0&&l>0?"+":"")+(l||0)+"%"}return e==="cents"?(t<0?"":"+")+Math.round(t)+" ct":t.toFixed(2)}function St(i,e,t){if(je.has(i))return $e(i,e,t);let r=e==="s"?t*1e3:e==="%"?t*100:t;return String(Number(r.toFixed(e==="%"?2:3)))}function Ct(i,{name:e,unit:t,min:r,max:s}){let l=String(i).toLowerCase().replace(/\s+/g,""),c=je.get(e);if(c){let K=c.findIndex(h=>h.toLowerCase().replace(/\s+/g,"")===l);return K<0?null:Math.min(Math.max(K,r),s)}let d=/^([+-]?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/.exec(l);if(!d)return null;let f=({s:{"":.001,ms:.001,s:1},Hz:{"":1,hz:1,khz:1e3},"%":{"":.01,"%":.01},cents:{"":1,ct:1,cent:1,cents:1}}[t]??{"":1})[d[2]];return f===void 0?null:Math.min(Math.max(Number(d[1])*f,r),s)}function Zt(i){let e=new Set;for(let t=0;t<4;t++){let r=parseInt(i.slice(t*8,t*8+8),16);for(let s=0;s<32;s++)r>>>s&1&&e.add(t*32+s)}return e}var Ke=class{constructor(e,{host:t,openSocket:r}={}){this.handlers=e;this.openSocket=r??(l=>new WebSocket(l)),this.firstOpenSocket=this.openSocket,this.url=`ws://${t||location.host}/ws`;let s=()=>{document.visibilityState==="visible"&&this.reconnectNow()};addEventListener("online",s),addEventListener("focus",s),document.addEventListener("visibilitychange",s),setInterval(()=>{this.open&&!this.socket?.steady&&performance.now()-this.lastReply>5e3&&this.socket?.close()},1e3),this.connect()}handlers;socket=null;open=!1;failures=0;lastReply=0;openedAt=0;openSocket;firstOpenSocket;retry=0;url;use(e){this.openSocket=e??this.firstOpenSocket,this.failures=0;let t=this.socket;this.socket=null,this.open=!1,t?.close(),clearTimeout(this.retry),this.connect()}get transport(){return this.socket?.transport??""}get down(){return!this.open||!this.socket?.steady&&performance.now()-this.lastReply>2500}get everConnected(){return this.lastReply>0}connect(){clearTimeout(this.retry),this.retry=0;let e=this.openSocket(this.url);this.socket=e;let t=setTimeout(()=>{e.readyState===0&&e.close()},3e3);e.onopen=()=>{clearTimeout(t),this.open=!0,this.openedAt=performance.now(),this.failures=0,this.lastReply=performance.now()},e.onclose=()=>{clearTimeout(t),this.socket===e&&(this.open||this.failures++,this.open=!1,this.socket=null,this.retry=setTimeout(()=>this.connect(),this.failures<3?1e3:3e3))},e.onerror=()=>e.close(),e.onmessage=r=>{this.lastReply=performance.now();let[s,l,c,d]=String(r.data).split(" ");if(s==="s")return this.handlers.sequencer?.(l,Number(c),Number(d));if(s==="t")return this.handlers.keyTranspose?.(Number(l));if(s==="p")return this.handlers.patch?.(l,Number(c));s==="v"?this.handlers.value(Number(l),Number(c)):s==="b"||s==="m"?this.handlers.wheel(s,Number(l)):s==="k"?this.handlers.key?.(Number(l),c==="1"):s==="keys"&&l?.length===32?this.handlers.keys?.(Zt(l)):s==="load"&&this.handlers.load(Number(l),Number(c),Number(d))}}reconnectNow(){if(!(this.socket?.readyState===1&&!this.down)){if(this.socket?.readyState===1)return this.socket.close();this.failures=Math.min(this.failures,2),this.socket||this.connect()}}send(e){this.socket?.readyState===1&&this.socket.send(e)}set(e,t){this.send(`v ${e} ${Number(t.toPrecision(7))}`)}gesture(e,t){this.send(`g ${e} ${t?1:0}`)}noteOn(e,t){this.send(`n ${e} ${t}`)}noteOff(e){this.send(`n ${e} 0`)}allNotesOff(){this.send("a")}bend(e){this.send(`b ${e.toFixed(4)}`)}mod(e){this.send(`m ${e.toFixed(4)}`)}sequencer(e){this.send(`s ${e}`)}legato(e){this.send(`l ${e?1:0}`)}keyTranspose(e){this.send(`t ${e?1:0}`)}patch(e){this.send(`p ${e}`)}};function pe(i,e){customElements.get(i)||customElements.define(i,e)}function X(i,e,t){return Math.min(t,Math.max(e,i))}function V(i,e,t){let r=i.getAttribute(e);if(r===null||r==="")return t;let s=Number(r);return Number.isFinite(s)?s:t}function Tt(i,e){return e?Math.round(i/e)*e:i}function Je(i=""){let e=String(i??"").trim();if(!e)return[];let t=e.includes("|")?"|":",";return e.split(t).map(r=>r.trim())}function ei(i,e=""){let t=Array.isArray(e)?e:Je(e);if(!t.length)return null;let r=Number(i);if(!Number.isFinite(r))return null;let s=Math.round(r);if(Math.abs(r-s)>1e-6)return null;let l=t[s];return l?String(l):null}function ti(i,e=null){let t=Number(e);if(e!==null&&e!==""&&Number.isFinite(t))return Math.min(12,Math.max(0,Math.round(t)));let r=Number(i);if(!(r>0)||!Number.isFinite(r))return 2;for(let s=0;s<=12;s+=1){let l=r*10**s,c=Math.max(1e-7,Math.abs(l)*1e-7);if(Math.abs(l-Math.round(l))<=c)return s}return 12}function Pe(i,e,t=null){let r=Number(i);if(!Number.isFinite(r))return String(i);let s=r.toFixed(ti(e,t));return!(t===null&&!(Number(e)>0))||!s.includes(".")?s:s.replace(/0+$/,"").replace(/\.$/,"")}function Nt(i,e,t="",r="",s=null,l=null){let c=ei(i,r);if(c!==null)return c;if(l?.minLabel&&Number.isFinite(l.min)&&i<=l.min)return l.minLabel;if(l?.maxLabel&&Number.isFinite(l.max)&&i>=l.max)return l.maxLabel;let d=String(t??""),p=d&&/^[\p{L}]/u.test(d)?" ":"";return`${Pe(i,e,s)}${p}${d}`}function Qe(i,e,t={}){return{parameterID:i.parameterID||i.getAttribute?.("parameter-id")||"",value:e,kind:i.parameterKind||i.getAttribute?.("parameter-kind")||"continuous",source:t.source??"control",cancelled:!1,...t}}function re(i,e=i.value,t={}){i._parameterGestureActive||(i._parameterGestureActive=!0,i._parameterGestureStartValue=e,i.dispatchEvent(new CustomEvent("parameter-begin",{bubbles:!0,composed:!0,detail:Qe(i,e,t)})))}function fe(i,e=i.value,t={}){re(i,e,t),i.dispatchEvent(new CustomEvent("parameter-edit",{bubbles:!0,composed:!0,detail:Qe(i,e,t)}))}function ae(i,e=i.value,t={}){if(!i._parameterGestureActive)return;i._parameterGestureActive=!1;let r=!!t.cancelled,s=r?i._parameterGestureStartValue:e;delete i._parameterGestureStartValue,r&&(typeof i.setValue=="function"?i.setValue(s,!1,"cancel"):"value"in Object(i)&&(i.value=s)),i.dispatchEvent(new CustomEvent("parameter-end",{bubbles:!0,composed:!0,detail:Qe(i,s,t)}))}function Se(i){return Je(i.getAttribute("text")||"").filter(Boolean)}var Ze=class extends HTMLElement{static get observedAttributes(){return["label","mode","name","parameter-id","section","pressed","text","value","disabled","aria-label","aria-description"]}constructor(){super(),this.flashTimer=0,this.root=this.attachShadow({mode:"open"}),this.root.innerHTML=`
      <style>
        :host {
          display: inline-block;
          --compost-button-flash-ms: 180ms;
          --_accent: var(--compost-accent, AccentColor);
          font: inherit;
          -webkit-user-select: none;
          user-select: none;
        }
        button {
          box-sizing: border-box;
          width: var(--compost-button-width, var(--compost-button-size, 4em));
          height: var(--compost-button-height, var(--compost-button-size, 4em));
          border: 1px solid currentColor;
          border-radius: 0;
          background: Canvas;
          color: inherit;
          cursor: pointer;
          font: inherit;
          display: grid;
          place-items: center;
          padding: 0;
          text-align: center;
          touch-action: manipulation;
          position: relative;
        }
        :host([pressed]) button,
        :host([data-active-flash]) button {
          background: var(--_accent);
          color: AccentColorText;
        }
        button:disabled {
          cursor: default;
          opacity: 0.45;
        }
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        :host([midi-map-state~="active"]) button {
          outline: 2px solid var(--_accent);
          outline-offset: 2px;
        }
        :host([midi-map-state~="active"][midi-map-state~="pulse"]) button {
          outline-offset: 4px;
        }
        :host([midi-map-state~="mode"][midi-map-state~="label"]) .midi-map-label::after {
          content: var(--midi-map-label);
          position: absolute;
          left: 50%;
          bottom: 0.55em;
          z-index: 2;
          max-width: calc(100% - 0.625em);
          color: var(--_accent);
          font-size: 0.65em;
          font-weight: 700;
          font-variant-numeric: lining-nums tabular-nums;
          line-height: 1;
          overflow: hidden;
          pointer-events: none;
          text-overflow: ellipsis;
          transform: translateX(-50%);
          white-space: nowrap;
        }
        .content {
          grid-area: 1 / 1;
          position: relative;
          z-index: 1;
          display: grid;
          place-items: center;
          width: 100%;
          height: 100%;
          padding: var(--compost-button-label-padding, 0 8px);
          pointer-events: none;
          font-size: var(--compost-button-label-size, 0.75em);
          text-align: center;
          line-height: 1;
        }
        :host([midi-map-state~="mode"][midi-map-state~="label"]) .content {
          transform: translateY(-0.45em);
        }
        slot {
          display: grid;
          place-items: center;
          width: 100%;
          height: 100%;
          line-height: 1.05;
          overflow-wrap: normal;
          word-break: normal;
          white-space: normal;
        }
        .midi-map-label {
          position: absolute;
          inset: 0;
          display: block;
          pointer-events: none;
          z-index: 2;
        }
        .fallback {
          display: block;
          line-height: 1.05;
          max-width: var(--compost-button-label-max-width, calc(100% - 0.75em));
          overflow: visible;
          overflow-wrap: normal;
          text-overflow: clip;
          word-break: normal;
          white-space: normal;
        }
        .cycle-fallback { display: none; }
        :host([mode="cycle"]) slot { display: none; }
        :host([mode="cycle"]) .cycle-fallback { display: block; }
        ::slotted(*) {
          display: block;
          line-height: 1.05;
          max-width: var(--compost-button-label-max-width, calc(100% - 0.75em));
          overflow-wrap: normal;
          word-break: normal;
          white-space: normal;
        }
      </style>
      <button part="button" type="button">
        <span class="content" part="label">
          <slot><span class="fallback"></span></slot>
          <span class="fallback cycle-fallback"></span>
        </span>
        <span class="midi-map-label" part="midi-map-label" aria-hidden="true"></span>
      </button>`,this.button=this.root.querySelector("button"),this.fallback=this.root.querySelector(".fallback"),this.cycleFallback=this.root.querySelector(".cycle-fallback"),this.button.addEventListener("click",e=>{if(this.mode==="cycle"){this.stepChoice(e.shiftKey?-1:1);return}if(this.mode!=="switch"){this.trigger("control");return}re(this,this.value),this.pressed=!this.pressed,fe(this,this.value),this.dispatchEvent(new Event("change",{bubbles:!0,composed:!0})),ae(this,this.value)}),this.button.addEventListener("keydown",e=>this.handleCycleKeyDown(e))}connectedCallback(){this.refresh()}disconnectedCallback(){clearTimeout(this.flashTimer)}focus(e){this.button?.focus(e)}blur(){this.button?.blur()}attributeChangedCallback(e){e==="value"?this.setValue(V(this,"value",this.value),!1):(e==="mode"||e==="text")&&this.mode==="cycle"&&this.setValue(this.value,!1),this.refresh()}get mode(){let e=this.getAttribute("mode");return e==="switch"||e==="cycle"?e:"trigger"}get pressed(){return this.hasAttribute("pressed")}set pressed(e){this.toggleAttribute("pressed",!!e)}get value(){if(this.mode==="cycle"){let e=Math.max(0,Se(this).length-1);return X(Math.round(V(this,"value",0)),0,e)}return this.pressed?1:0}set value(e){this.setValue(e,!1)}get parameterID(){return this.getAttribute("parameter-id")||""}get parameterKind(){return this.mode==="trigger"?"trigger":"discrete"}get transientParameter(){return this.mode==="trigger"}get parameterValues(){return this.mode==="cycle"?Se(this).map((e,t)=>t):null}get min(){return this.mode==="cycle"?0:void 0}get max(){return this.mode==="cycle"?Math.max(0,Se(this).length-1):void 0}get step(){return this.mode==="cycle"?1:void 0}get disabled(){return this.hasAttribute("disabled")}set disabled(e){this.toggleAttribute("disabled",!!e)}setValue(e,t=!0,r="api"){if(this.mode==="cycle"){let l=Se(this),c=Number(e);if(!l.length||!Number.isFinite(c))return!1;let d=this.value,p=X(Math.round(c),0,l.length-1),f=d!==p;return!f&&this.getAttribute("value")===String(p)?!1:(t&&f&&re(this,d,{source:r}),this.setAttribute("value",String(p)),t&&f&&(fe(this,p,{source:r}),this.dispatchEvent(new Event("change",{bubbles:!0,composed:!0})),ae(this,p,{source:r})),f)}let s=Number(e)>=.5;if(this.mode!=="switch"){t&&s&&this.trigger(r);return}this.pressed!==s&&(this.pressed=s,t&&(re(this,s?0:1,{source:r}),fe(this,this.value,{source:r}),this.dispatchEvent(new Event("change",{bubbles:!0,composed:!0})),ae(this,this.value,{source:r})))}stepChoice(e,t="control"){let r=Se(this).length;return this.mode!=="cycle"||this.disabled||!r?!1:this.setValue((this.value+e+r)%r,!0,t)}handleCycleKeyDown(e){if(this.mode!=="cycle"||this.disabled)return;let t={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1};e.key in t?(e.preventDefault(),this.stepChoice(t[e.key])):(e.key==="Home"||e.key==="End")&&(e.preventDefault(),this.setValue(e.key==="Home"?0:this.max,!0,"control"))}trigger(e="control"){this.mode!=="cycle"&&(this.mode!=="switch"&&this.flashActive(),this.dispatchEvent(new CustomEvent("button-trigger",{bubbles:!0,composed:!0,detail:{name:this.getAttribute("name")||"",parameterID:this.parameterID,value:1,source:e}})),re(this,0,{source:e}),fe(this,1,{source:e}),fe(this,0,{source:e}),ae(this,0,{source:e}))}flashActive(){clearTimeout(this.flashTimer),this.setAttribute("data-active-flash","");let e=this.readDurationCSS("--compost-button-flash-ms",180);this.flashTimer=setTimeout(()=>{this.removeAttribute("data-active-flash"),this.flashTimer=0},e)}readDurationCSS(e,t){let r=getComputedStyle(this).getPropertyValue(e).trim();if(!r)return t;if(r.endsWith("ms"))return Number.parseFloat(r)||t;if(r.endsWith("s"))return(Number.parseFloat(r)||t/1e3)*1e3;let s=Number.parseFloat(r);return Number.isFinite(s)?s:t}refresh(){let e=this.getAttribute("label")||"";this.fallback.textContent=e;let t=Se(this),r=t[this.value]||"";this.cycleFallback.textContent=r,this.button.disabled=this.disabled||this.mode==="cycle"&&!t.length;let s=this.getAttribute("aria-label")||e;this.button.setAttribute("aria-label",this.mode==="cycle"?[s,r].filter(Boolean).join(": ")||"Choice":s||this.textContent.trim()||"Button"),this.hasAttribute("aria-description")?this.button.setAttribute("aria-description",this.getAttribute("aria-description")):this.button.removeAttribute("aria-description"),this.mode==="switch"?this.button.setAttribute("aria-pressed",String(this.pressed)):this.button.removeAttribute("aria-pressed")}};pe("compost-button",Ze);var ii=new Set(["linear","log","gain"]),et=1e-12,j=[[-90,0],[-60,.1],[-48,.17],[-36,.25],[-24,.35],[-12,.5],[-6,.6],[0,.7],[6,.85],[12,1]];function Be(i,e,t){return Math.min(t,Math.max(e,i))}function Ce(i){return Be(Number(i),0,1)}function ie(i,e=null){if(i==null||i==="")return e;let t=Number(i);return Number.isFinite(t)?t:e}function ni(i){if(i==null||i==="")return null;let e=String(i).trim().toLowerCase();return ii.has(e)?e:null}function se(i){return ni(i)||"linear"}function Lt(i={}){let e=ie(i.min,0),t=ie(i.max,1),r=i.mid??i.mappingMid??i.midiMid,s=i.hasMid??i.midIsExplicit??ie(r,null)!==null,l=e+(t-e)/2,c=ie(r,l),d=se(i.curve),p=ie(i.shape,null),f=Math.max(et,ie(p,d==="log"&&s?ai({min:e,max:t,mid:c}):1));return{min:e,max:t,mid:c,shape:f,hasMid:s,curve:ri(d,{min:e,max:t,mid:c})}}function Oe(i,e={}){let t=Lt(e),r=Ce(i);if(t.max===t.min)return t.min;if(t.curve==="gain"){let s=Ve(t.min),l=Ve(t.max);return ui(s+r*(l-s))}return t.curve==="log"?t.min*(t.max/t.min)**r**t.shape:t.hasMid&&Pt(t.mid,t.min,t.max)?oi(r,t):t.min+(t.max-t.min)*r}function Te(i,e={}){let t=Lt(e),r=ie(i,t.min);if(t.max===t.min)return 0;let s=Math.min(t.min,t.max),l=Math.max(t.min,t.max),c=Be(r,s,l);if(t.curve==="gain"){let d=Ve(t.min),p=Ve(t.max);return Ce((Ve(c)-d)/(p-d))}if(t.curve==="log"){let d=Math.log(c/t.min)/Math.log(t.max/t.min);return Ce(d**(1/t.shape))}return t.hasMid&&Pt(t.mid,t.min,t.max)?li(c,t):Ce((c-t.min)/(t.max-t.min))}function Mt(i,e,t={}){let r=Te(i,t);return Oe(r+Number(e||0),t)}function At(i={}){let e=ie(i.positionStep,null);if(e!==null&&e>0)return Be(e,0,1);let t=ie(i.min,0),r=ie(i.max,1),s=Math.abs(r-t);if(!(s>0))return .01;let l=ie(i.step,null),c=l!==null&&l>0?Math.abs(l)/s:.01;return Be(Math.max(.01,c),0,1)}function ri(i,{min:e,max:t}){return i==="log"&&!(e>0&&t>0&&e!==t)?"linear":i}function ai({min:i,max:e,mid:t}){if(!(i>0&&e>0&&i!==e&&si(t,i,e))||Math.abs(t-i)<=et||Math.abs(t-e)<=et)return 1;let r=Math.log(t/i)/Math.log(e/i);return r>0&&r<1?Math.log(r)/Math.log(.5):1}function si(i,e,t){return i>=Math.min(e,t)&&i<=Math.max(e,t)}function Pt(i,e,t){return i>Math.min(e,t)&&i<Math.max(e,t)}function oi(i,e){return i<=.5?e.min+(e.mid-e.min)*(i/.5):e.mid+(e.max-e.mid)*((i-.5)/.5)}function li(i,e){return(e.max>=e.min?i<=e.mid:i>=e.mid)?Ce(.5*((i-e.min)/(e.mid-e.min))):Ce(.5+.5*((i-e.mid)/(e.max-e.mid)))}function Ve(i){let e=j.findIndex(([s])=>i<=s),t=e===-1?j.length-1:e===0?1:e,r=t-1;return Vt(i,j[r][0],j[t][0],j[r][1],j[t][1])}function ui(i){let e=j.findIndex(([,s])=>i<=s),t=e===-1?j.length-1:e===0?1:e,r=t-1;return Vt(i,j[r][1],j[t][1],j[r][0],j[t][0])}function Vt(i,e,t,r,s){return r+(i-e)/(t-e)*(s-r)}function Ot(i,{dispatch:e=!0}={}){let t=350,r=24,s=12,l=[],c=(v,S,M)=>{let P=$=>S($);i.addEventListener(v,P,M),l.push({type:v,listener:P,capture:!!M.capture})},d=new WeakSet,p=null,f=null,K=0,h=(v,S=null)=>Array.from(v.changedTouches??[]).find(M=>S===null||M.identifier===S)??null;return c("touchstart",v=>{if(v.touches?.length!==1){p=null,f=null;return}let S=h(v);if(!S)return;let M=v.composedPath()[0];f&&performance.now()-f.time<=t&&Math.hypot(S.clientX-f.x,S.clientY-f.y)<=r&&(e===!1||M===f.target)&&v.preventDefault(),p={identifier:S.identifier,x:S.clientX,y:S.clientY,target:v.composedPath()[0]}},{passive:!1}),c("touchmove",v=>{if(!p)return;let S=h(v,p.identifier);S&&Math.hypot(S.clientX-p.x,S.clientY-p.y)>s&&(p=null)},{passive:!0}),c("touchcancel",()=>{p=null,f=null},{passive:!0}),c("touchend",v=>{let S=p&&h(v,p.identifier),M=v.composedPath()[0];if(!S||v.defaultPrevented||Math.hypot(S.clientX-p.x,S.clientY-p.y)>s){p=null,f=null;return}let P=performance.now(),$=f&&P-f.time<=t&&f.target===M&&Math.hypot(S.clientX-f.x,S.clientY-f.y)<=r;if(p=null,!$){f={time:P,x:S.clientX,y:S.clientY,target:M};return}if(f=null,K=P+t,v.preventDefault(),!e||!(M instanceof EventTarget))return;let H=new MouseEvent("dblclick",{bubbles:!0,composed:!0,cancelable:!0,detail:2,clientX:S.clientX,clientY:S.clientY,altKey:v.altKey,ctrlKey:v.ctrlKey,metaKey:v.metaKey,shiftKey:v.shiftKey,view:window});d.add(H),M.dispatchEvent(H)},{passive:!1}),c("dblclick",v=>{performance.now()>=K||d.has(v)||(v.preventDefault(),v.stopImmediatePropagation())},{capture:!0}),()=>{for(let{type:v,listener:S,capture:M}of l)i.removeEventListener(v,S,M)}}var mi="input, textarea, select, [contenteditable]",It=4,tt=380;function x(i,e){let t=Number(i);return Number.isFinite(t)?t:e}function oe(i,e,t){t===null?i.removeAttribute?.(e):i.setAttribute?.(e,String(t))}function pi(i,e){let t=i.composedPath?.()[0]??i.target;return t!==e&&!!t?.closest?.(mi)}function it(i){return["continuous","discrete","trigger"].includes(i)?i:"continuous"}function ze(i,e={}){if(!i?.addEventListener||!i?.setAttribute)throw new TypeError("createValueControl needs a semantic HTML element.");let t=e.eventTarget??i,r=e.pointerTarget===void 0?i:e.pointerTarget,s=i.ownerDocument??globalThis.document,l=s?.defaultView??globalThis.window??globalThis,c=new Map(["role","tabindex","aria-label","aria-valuemin","aria-valuemax","aria-valuenow","aria-valuetext","aria-orientation","aria-disabled"].map(n=>[n,i.getAttribute?.(n)??null])),d=!1,p=!1,f=0,K=s?.activeElement===i,h=null,v=null,S=typeof e.draw=="function"?e.draw:()=>{},M=typeof e.formatValue=="function"?e.formatValue:null,P=e.text??"",$=e.displayFractionDigits??null,H=e.minLabel??"",J=e.maxLabel??"",le=e.role??"slider",ge=e.ariaLabel??null,I=e.editor??null,z=null,ue=0,G=null,ve=0,q=!!(e.allowEmpty&&e.value===null),ce=!!(e.disabled??e.readOnly),de=e.orientation==="horizontal"||e.orientation===void 0&&e.drag?.axis==="x"?"horizontal":"vertical",w={axis:e.drag?.axis==="x"?"x":"y",mode:e.drag?.mode==="position"?"position":"relative",distance:Math.max(1,x(e.drag?.distance,180)),fineScale:Math.max(0,x(e.drag?.fineScale,.1)),scale:Math.max(0,x(e.drag?.scale,1)),pointerLock:!!e.drag?.pointerLock},a={element:i,eventTarget:t,pointerTarget:r,parameterID:String(e.parameterID??""),parameterKind:it(e.parameterKind??e.kind),parameterValues:null,allowEmpty:!!e.allowEmpty,placeholder:String(e.placeholder??""),keyboardMode:e.keyboardMode==="value"?"value":"normalised",get empty(){return q},get editing(){return!!z},name:String(e.name??e.label??e.parameterID??"Parameter"),label:String(e.label??e.name??e.parameterID??"Parameter"),min:x(e.min,0),max:x(e.max,1),mid:e.mid==null?null:x(e.mid,null),curve:se(e.curve),shape:e.shape==null?null:Math.max(Number.EPSILON,x(e.shape,1)),positionStep:e.positionStep==null?null:Math.max(0,x(e.positionStep,0)),step:Math.max(0,x(e.step,0)),unit:String(e.unit??""),resetValue:x(e.resetValue??e.defaultValue??e.value,(x(e.min,0)+x(e.max,1))/2),setValue(n,u=!1,b="external"){if(d||u&&(a.disabled||p))return;!u&&z&&Y(!1);let g=a.allowEmpty&&(n==null||n==="");if(!g){let U=Number(n);if(!Number.isFinite(U))return}let _=g?null:he(Number(n));if(_===a.value&&q===g)return;let C=f;u&&(re(Q,a.value,{source:b}),d||p||f!==C)||(q=g,g||(ve=_),u&&h&&!g&&(h.lastAppliedValue=_),R(),u&&!d&&!p&&f===C&&fe(Q,_,{source:b}))},configure(n={}){if(d||p)return a;let u=L(n),b=n.value!==void 0||n.empty===!0;return u&&(p=!0,f+=1,Y(!1),k(),Q._parameterGestureActive&&ae(Q,a.value,{cancelled:!0})),n.parameterID!==void 0&&(a.parameterID=String(n.parameterID)),(n.parameterKind!==void 0||n.kind!==void 0)&&(a.parameterKind=it(n.parameterKind??n.kind)),n.name!==void 0&&(a.name=String(n.name)),(n.label!==void 0||n.name!==void 0)&&(a.label=String(n.label??n.name)),n.min!==void 0&&(a.min=x(n.min,a.min)),n.max!==void 0&&(a.max=x(n.max,a.max)),a.min>a.max&&([a.min,a.max]=[a.max,a.min]),n.mid!==void 0&&(a.mid=n.mid==null?null:x(n.mid,a.mid)),n.curve!==void 0&&(a.curve=se(n.curve)),n.shape!==void 0&&(a.shape=n.shape==null?null:Math.max(Number.EPSILON,x(n.shape,a.shape??1))),n.positionStep!==void 0&&(a.positionStep=n.positionStep==null?null:Math.max(0,x(n.positionStep,a.positionStep??0))),n.step!==void 0&&(a.step=Math.max(0,x(n.step,a.step))),n.unit!==void 0&&(a.unit=String(n.unit)),(n.resetValue!==void 0||n.defaultValue!==void 0)&&(a.resetValue=x(n.resetValue??n.defaultValue,a.resetValue)),(n.disabled!==void 0||n.readOnly!==void 0)&&(ce=!!(n.disabled??n.readOnly)),n.allowEmpty!==void 0&&(a.allowEmpty=!!n.allowEmpty,!a.allowEmpty&&q&&a.setValue(a.min,!1)),n.placeholder!==void 0&&(a.placeholder=String(n.placeholder??"")),n.orientation!==void 0&&(de=n.orientation==="horizontal"?"horizontal":"vertical"),n.drag&&(w={axis:n.drag.axis==="x"?"x":n.drag.axis==="y"?"y":w.axis,mode:n.drag.mode==="position"||n.drag.mode==="relative"?n.drag.mode:w.mode,distance:Math.max(1,x(n.drag.distance,w.distance)),fineScale:Math.max(0,x(n.drag.fineScale,w.fineScale)),scale:Math.max(0,x(n.drag.scale,w.scale)),pointerLock:n.drag.pointerLock===void 0?w.pointerLock:!!n.drag.pointerLock},n.orientation===void 0&&n.drag.axis!==void 0&&(de=w.axis==="x"?"horizontal":"vertical")),n.draw!==void 0&&(S=typeof n.draw=="function"?n.draw:()=>{}),n.formatValue!==void 0&&(M=typeof n.formatValue=="function"?n.formatValue:null),n.text!==void 0&&(P=n.text),n.displayFractionDigits!==void 0&&($=n.displayFractionDigits),n.minLabel!==void 0&&(H=String(n.minLabel)),n.maxLabel!==void 0&&(J=String(n.maxLabel)),n.role!==void 0&&(le=String(n.role)),n.ariaLabel!==void 0&&(ge=n.ariaLabel),n.editor!==void 0&&(I?.target?.removeEventListener?.("click",Fe),I=n.editor,I?.triggers?.click&&I.target?.addEventListener?.("click",Fe)),n.keyboardMode!==void 0&&(a.keyboardMode=n.keyboardMode==="value"?"value":"normalised"),a.resetValue=he(a.resetValue),b&&!u&&z&&Y(!1),(u||b)&&a.setValue(n.empty===!0?null:n.value===void 0?a.value:n.value,!1,"configure"),u&&(p=!1),R(),a},beginGesture(n="control"){!d&&!p&&!a.disabled&&re(Q,a.value,{source:n})},editValue(n,u="control"){!d&&!p&&!a.disabled&&(a.beginGesture(u),a.setValue(n,!0,u))},beginEdit(n,u=!0,b=!1){return ee(n,u,b)},finishEdit(n=!0,u=!1){Y(n,u)},endGesture(n=!1,u="control"){d||ae(Q,a.value,{cancelled:n,source:u})},reset(n="control"){d||p||a.disabled||(a.beginGesture(n),a.editValue(a.resetValue,n),a.endGesture(!1,n))},startPointerDrag(n){if(d||p||a.disabled||z||h||n.button!==void 0&&n.button!==0)return!1;n.preventDefault?.(),i.focus?.({preventScroll:!0});let u=n.pointerId,b=x(n.clientX,0),g=x(n.clientY,0),_=performance.now(),C=v&&_-v.time<tt&&Math.hypot(b-v.x,g-v.y)<=It,U=r??n.currentTarget??n.target??i;h={pointerID:u,target:U,startX:b,startY:g,lastX:b,lastY:g,moved:!1,edited:!1,fineCandidate:C,relative:w.mode==="relative"||!!n.shiftKey,locked:!1,rawPosition:a.empty||a.value===null?0:Te(a.value,W()),lastAppliedValue:a.value??a.min,pointerType:n.pointerType};let ne=h,we=f;try{U?.setPointerCapture?.(u)}catch{}return N(),a.beginGesture(),d||p||h!==ne||f!==we||(R(),w.mode==="position"&&!C&&!n.shiftKey&&o(n,!1),d||p||h!==ne||f!==we)?!1:(w.pointerLock&&me(),!0)},dispose(){if(!(d||p)){p=!0,f+=1,Y(!1),k(),Q._parameterGestureActive&&ae(Q,a.value,{cancelled:!0}),d=!0,i.removeEventListener("keydown",Ee),i.removeEventListener("focus",ye),i.removeEventListener("blur",ye),I?.target?.removeEventListener?.("click",Fe),r?.removeEventListener?.("pointerdown",a.startPointerDrag),r?.removeEventListener?.("dblclick",xt),G?.(),G=null;for(let[n,u]of c)oe(i,n,u);p=!1}}};Object.defineProperty(a,"value",{enumerable:!0,get:()=>q?null:ve,set:n=>a.setValue(n,!1)}),Object.defineProperty(a,"disabled",{enumerable:!0,get:()=>ce,set:n=>a.configure({disabled:n})}),Object.defineProperty(a,"readOnly",{enumerable:!0,get:()=>ce,set:n=>a.configure({readOnly:n})});let Q={get parameterID(){return a.parameterID},get parameterKind(){return a.parameterKind},get value(){return a.value},setValue:a.setValue,dispatchEvent:n=>t.dispatchEvent(n)};function W(){return{min:a.min,max:a.max,mid:a.mid,curve:a.curve,shape:a.shape}}function he(n){let u=X(n,a.min,a.max);if(!a.step)return u;let b=(a.max-a.min)/a.step,g=Math.floor(b+Number.EPSILON*Math.max(1,Math.abs(b))*4);return X(a.min+Tt(u-a.min,a.step),a.min,Math.min(a.max,a.min+g*a.step))}function Ae(){return a.empty?a.placeholder||"empty":M?String(M(a.value,a)):Nt(a.value,a.step,a.unit,P,$,{min:a.min,max:a.max,minLabel:H,maxLabel:J})}function R(){if(d)return;let n=Ae();i.tabIndex=a.disabled?-1:0,oe(i,"role",le),oe(i,"aria-label",ge??a.label),oe(i,"aria-valuemin",a.min),oe(i,"aria-valuemax",a.max),oe(i,"aria-valuenow",a.empty?null:a.value),oe(i,"aria-valuetext",n),oe(i,"aria-orientation",de),oe(i,"aria-disabled",a.disabled?"true":"false"),S({value:a.value,position:a.empty?0:Te(a.value,W()),valueText:n,focused:K,dragging:!!h,disabled:a.disabled})}function ye(n){K=n.type==="focus",R()}function Ee(n){if(d||a.disabled||pi(n,i)||z)return;let u=I;if(u?.triggers?.keydown&&(!u.enabled||u.enabled(a))&&!n.metaKey&&!n.ctrlKey&&!n.altKey&&(n.key==="Enter"||/^[0-9.+-]$/u.test(n.key))){n.preventDefault?.(),ee(n.key==="Enter"?void 0:n.key,n.key==="Enter",!1);return}if(n.key==="Escape"&&h){n.preventDefault(),k();return}if(h)return;let b=De(),g=_e(b),_=n.altKey?g:b,C={ArrowUp:_,ArrowRight:_,ArrowDown:-_,ArrowLeft:-_,PageUp:g,PageDown:-g}[n.key],U=null;if(n.key==="Home")U=a.min;else if(n.key==="End")U=a.max;else if(C!==void 0){let ne=a.value??a.min;U=a.keyboardMode==="value"?ne+C:Mt(ne,C,W())}else if(["Escape","Delete","Backspace"].includes(n.key)){n.preventDefault(),a.reset();return}else return;n.preventDefault(),a.beginGesture(),a.editValue(U),a.endGesture()}function De(){return a.keyboardMode==="value"?a.step>0?a.step:Math.abs(a.max-a.min)/100||.01:At({...W(),step:a.step,positionStep:a.positionStep})}function _e(n){return a.keyboardMode==="value"?Math.max(n*10,Math.abs(a.max-a.min)/100||n*10):Math.min(1,n*10)}function Re(n){return w.axis==="x"?x(n.clientX,0):-x(n.clientY,0)}function xe(n,u,b=!0){let g=n.lastAppliedValue;return a.editValue(u),h!==n?!1:(b&&n.lastAppliedValue!==g&&(n.edited=!0),!0)}function o(n,u=!0){let b=h,g=h?.target?.getBoundingClientRect?.();if(!g)return;let _=w.axis==="x"?g.width:g.height,C=w.axis==="x"?x(n.clientX,g.left)-g.left:g.bottom-x(n.clientY,g.bottom);if(_>0){let U=X(C/_,0,1);b.rawPosition=U,xe(b,Oe(U,W()),u)}}function m(n){if(!h||n.pointerId!==h.pointerID||h.locked)return;if(n.buttons===0)return y(n);let u=h,b=x(n.clientX,u.lastX),g=x(n.clientY,u.lastY);if(Math.hypot(b-u.startX,g-u.startY)>It&&(u.moved=!0),!(!u.moved&&u.fineCandidate)){if(n.shiftKey&&!u.relative){u.relative=!0,u.lastX=b,u.lastY=g;return}if(!u.relative)o(n);else{let C=w.axis==="x"?u.lastX:-u.lastY,U=Re(n)-C,ne=u.fineCandidate||n.shiftKey;u.lastAppliedValue!==a.value&&(u.rawPosition=a.empty||a.value===null?0:Te(a.value,W())),u.rawPosition=X(u.rawPosition+U/w.distance*w.scale*(ne?w.fineScale:1),0,1),xe(u,Oe(u.rawPosition,W()))}h===u&&(u.lastX=b,u.lastY=g,n.preventDefault?.())}}function y(n,u=!1){if(!h||n?.pointerId!==void 0&&n.pointerId!==h.pointerID)return;let b=h;if(h=null,clearTimeout(b.lockFallbackTimer),A(b.target),b.target?.hasPointerCapture?.(b.pointerID))try{b.target.releasePointerCapture(b.pointerID)}catch{}if(Ye(b.target),R(),u){v=null,a.endGesture(!0);return}if(!b.moved&&!b.edited){let g=performance.now();if(b.fineCandidate){v=null,ue=g+tt,a.editValue(a.resetValue),a.endGesture();return}if(b.pointerType==="touch"&&(I?.touchTap||I?.triggers?.touchTap)){v=null,ee(void 0,!0,!0);return}v={time:g,x:b.startX,y:b.startY}}else v=null,ue=performance.now()+tt;a.endGesture()}function k(){y(null,!0)}function E(n){y(n,!0)}function T(n){y(n,!1)}function N(){l?.addEventListener?.("pointermove",m),l?.addEventListener?.("pointerup",y),l?.addEventListener?.("pointercancel",E),l?.addEventListener?.("blur",k),h?.target?.addEventListener?.("lostpointercapture",T),s?.addEventListener?.("mousemove",kt),s?.addEventListener?.("mouseup",Et),s?.addEventListener?.("pointerlockchange",yt),s?.addEventListener?.("pointerlockerror",te)}function A(n=h?.target){l?.removeEventListener?.("pointermove",m),l?.removeEventListener?.("pointerup",y),l?.removeEventListener?.("pointercancel",E),l?.removeEventListener?.("blur",k),n?.removeEventListener?.("lostpointercapture",T),s?.removeEventListener?.("mousemove",kt),s?.removeEventListener?.("mouseup",Et),s?.removeEventListener?.("pointerlockchange",yt),s?.removeEventListener?.("pointerlockerror",te)}function L(n){if(n.parameterID!==void 0&&String(n.parameterID)!==a.parameterID||(n.parameterKind!==void 0||n.kind!==void 0)&&it(n.parameterKind??n.kind)!==a.parameterKind||n.orientation!==void 0&&(n.orientation==="horizontal"?"horizontal":"vertical")!==de)return!0;if(n.drag!==void 0){let u=n.drag.axis==="x"?"x":n.drag.axis==="y"?"y":w.axis,b=n.drag.mode==="position"||n.drag.mode==="relative"?n.drag.mode:w.mode,g=Math.max(1,x(n.drag.distance,w.distance)),_=Math.max(0,x(n.drag.fineScale,w.fineScale)),C=Math.max(0,x(n.drag.scale,w.scale)),U=n.drag.pointerLock===void 0?w.pointerLock:!!n.drag.pointerLock;if(u!==w.axis||b!==w.mode||g!==w.distance||_!==w.fineScale||C!==w.scale||U!==w.pointerLock)return!0}if((n.disabled!==void 0||n.readOnly!==void 0)&&!!(n.disabled??n.readOnly)!==ce||n.min!==void 0&&x(n.min,a.min)!==a.min||n.max!==void 0&&x(n.max,a.max)!==a.max||n.mid!==void 0&&(n.mid==null?null:x(n.mid,a.mid))!==a.mid||n.curve!==void 0&&se(n.curve)!==a.curve||n.shape!==void 0&&(n.shape==null?null:Math.max(Number.EPSILON,x(n.shape,a.shape??1)))!==a.shape||n.positionStep!==void 0&&(n.positionStep==null?null:Math.max(0,x(n.positionStep,a.positionStep??0)))!==a.positionStep||n.step!==void 0&&Math.max(0,x(n.step,a.step))!==a.step||n.allowEmpty!==void 0&&!!n.allowEmpty!==a.allowEmpty||n.keyboardMode!==void 0&&(n.keyboardMode==="value"?"value":"normalised")!==a.keyboardMode||n.editor!==void 0&&Z(n.editor))return!0;if(n.resetValue!==void 0||n.defaultValue!==void 0){let u=x(n.resetValue??n.defaultValue,a.resetValue);if(he(u)!==a.resetValue)return!0}return!1}function Z(n){return n===I?!1:!n||!I?!0:n.target!==I.target||n.triggers?.click!==I.triggers?.click||n.triggers?.keydown!==I.triggers?.keydown||n.triggers?.touchTap!==I.triggers?.touchTap||n.touchTap!==I.touchTap}function ee(n,u,b){let g=I;if(d||!g||z||a.disabled||g.enabled&&!g.enabled(a))return!1;let _=g.target;if(!_?.replaceChildren)return!1;let C=s?.createElement?.("input")??globalThis.document?.createElement?.("input");if(!C)return!1;b||a.beginGesture("control");let U=n??g.initialValue?.(a)??g.format?.(a.value,a)??Ae();C.className=g.className??"value-editor",g.part&&C.setAttribute("part",g.part),C.type="text",C.inputMode=g.inputMode??"decimal",C.min=String(a.min),C.max=String(a.max),C.step=String(a.step),C.value=String(U),g.ariaLabel&&C.setAttribute("aria-label",String(g.ariaLabel(a)));let ne={input:C,openedOn:u?C.value:null};z=ne,g.onStateChange?.(!0,a);let we=(ke,Qt=!1)=>Y(ke,Qt,ne);return C.addEventListener("keydown",ke=>{ke.stopPropagation?.(),ke.key==="Enter"?(ke.preventDefault?.(),we(!0,!0)):ke.key==="Escape"&&(ke.preventDefault?.(),we(!1,!0))}),C.addEventListener("blur",()=>we(!0)),_.replaceChildren(C),C.focus?.(),u?C.select?.():C.setSelectionRange?.(C.value.length,C.value.length),!0}function Y(n,u,b=z){if(!b||b!==z)return;z=null;let g=I,_=g?.parse?.(b.input.value,a)??{valid:Number.isFinite(Number(b.input.value)),value:Number(b.input.value)};g?.onStateChange?.(!1,a),n&&_.valid&&b.input.value!==b.openedOn?(a.editValue(_.value,"control"),R(),a.endGesture(!1,"control")):(R(),a.endGesture(!0,"control")),u&&g?.restoreFocus?.(a)}function B(n){if(!n)return!1;let u=n.getRootNode?.();return s?.pointerLockElement===n||u?.pointerLockElement===n||u?.host&&s?.pointerLockElement===u.host}function F(){return B(h?.target)}function me(){try{let n=h,u=n?.target?.requestPointerLock?.();u?.then?.(()=>{h!==n&&B(n?.target)&&s?.exitPointerLock?.()}),u?.catch?.(()=>{h===n?te():Ye(n?.target)})}catch{te()}}function te(){h&&(clearTimeout(h.lockFallbackTimer),h.locked=!1),F()&&s?.exitPointerLock?.()}function yt(){if(!h){F()&&s?.exitPointerLock?.();return}F()?(h.locked=!0,h.lockDeltaEvents=0,clearTimeout(h.lockFallbackTimer),h.lockFallbackTimer=setTimeout(()=>{h?.locked&&h.lockDeltaEvents===0&&(h.locked=!1,Ye(h.target))},350)):h.locked&&y({pointerId:h.pointerID},!0)}function kt(n){if(!h?.locked||!F())return;let u=h,b=x(w.axis==="x"?n.movementX:-n.movementY,0);b!==0&&(u.moved=!0,u.lockDeltaEvents+=1),u.lastAppliedValue!==a.value&&(u.rawPosition=a.empty||a.value===null?0:Te(a.value,W())),u.rawPosition=X(u.rawPosition+b/w.distance*w.scale*(n.shiftKey?w.fineScale:1),0,1),xe(u,Oe(u.rawPosition,W()))}function Et(n){h?.locked&&(n.button===void 0||n.button===0)&&y({pointerId:h.pointerID})}function Ye(n=h?.target){B(n)&&s?.exitPointerLock?.()}function Fe(n){n.preventDefault?.(),n.stopPropagation?.(),ee(void 0,!0,!1)}function xt(n){if(performance.now()<ue){n.preventDefault?.();return}n.preventDefault?.(),v=null,a.reset()}return a.min>a.max&&([a.min,a.max]=[a.max,a.min]),a.resetValue=he(a.resetValue),ve=a.resetValue,e.allowEmpty&&e.value===null?q=!0:a.setValue(e.value??a.resetValue,!1),i.addEventListener("keydown",Ee),i.addEventListener("focus",ye),i.addEventListener("blur",ye),r?.addEventListener?.("pointerdown",a.startPointerDrag),r?.addEventListener?.("dblclick",xt),r?.addEventListener&&(G=Ot(r)),I?.triggers?.click&&I.target?.addEventListener?.("click",Fe),R(),a}var fi=1,nt=class extends HTMLElement{static get observedAttributes(){return["name","parameter-id","label","section","min","max","mid","curve","shape","position-step","step","display-fraction-digits","value","text","editable","unit","reset-value","min-label","max-label","disabled","pointer-lock","sweep"]}constructor(){super(),this.name="",this.parameterID="",this.label="Parameter",this.section="",this.min=0,this.max=1,this.mid=null,this.curve="linear",this.shape=1,this.positionStep=null,this.step=0,this.displayFractionDigits=null,this.unit="",this.valueText="",this.disconnectedValue=.5,this.resetValue=.5,this.minLabel="",this.maxLabel="",this.sweep=270,this.inputID=`compost-knob-${fi++}`,this.labelID=`${this.inputID}-label`,this.lastUpdateSource="control",this.valueControl=null,this.root=this.attachShadow({mode:"open"}),this.root.innerHTML=`
      <style>
        :host {
          --knob-scale: 1;
          --knob-dial-size: 4.75em;
          --knob-ring-width: 0.45em;
          --knob-ring-stroke-width: calc(var(--knob-ring-width) * var(--knob-scale));
          --knob-cap-size: calc(var(--knob-dial-size) - (var(--knob-ring-width) * 2));
          --knob-cap-inset: calc(((var(--knob-dial-size) - var(--knob-cap-size)) / 2) * var(--knob-scale));
          --knob-indicator-width: 1px;
          --knob-indicator-inset: calc(0.3em * var(--knob-scale));
          --knob-indicator-length: calc(0.8em * var(--knob-scale));
          --_accent: var(--compost-accent, AccentColor);
          --_muted: color-mix(in srgb, currentColor 65%, transparent);
          --_track: color-mix(in srgb, currentColor 30%, transparent);
          display: inline-block;
          vertical-align: top;
          -webkit-user-select: none;
          user-select: none;
        }
        :host(:focus-visible) {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        :host([midi-map-state~="active"]) {
          outline: 2px solid var(--_accent);
          outline-offset: 2px;
        }
        :host([midi-map-state~="active"][midi-map-state~="pulse"]) {
          outline-offset: 4px;
        }
        .knob {
          display: grid;
          justify-items: center;
          gap: calc(0.6em * var(--knob-scale));
          position: relative;
        }
        .dial {
          --arc-ratio: 0;
          --arc: 0deg;
          --sweep: 270deg;
          width: calc(var(--knob-dial-size) * var(--knob-scale));
          height: calc(var(--knob-dial-size) * var(--knob-scale));
          border-radius: 50%;
          display: grid;
          place-items: center;
          cursor: ns-resize;
          touch-action: none;
          position: relative;
        }
        .ring {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background:
            conic-gradient(from calc(var(--sweep) / -2),
              var(--_accent) 0deg var(--arc),
              var(--_track) var(--arc) var(--sweep),
              transparent var(--sweep));
          -webkit-mask:
            radial-gradient(farthest-side,
              transparent calc(100% - var(--knob-ring-stroke-width) - 1px),
              #000 calc(100% - var(--knob-ring-stroke-width) - 0.5px));
          mask:
            radial-gradient(farthest-side,
              transparent calc(100% - var(--knob-ring-stroke-width) - 1px),
              #000 calc(100% - var(--knob-ring-stroke-width) - 0.5px));
          pointer-events: none;
        }
        :host([disabled]) .knob {
          opacity: 0.45;
        }
        :host([disabled]) .dial,
        :host([disabled]) .value {
          cursor: default;
        }
        :host([midi-map-state~="mode"][midi-map-state~="label"]) .midi-map-label::after {
          content: var(--midi-map-label);
          position: absolute;
          left: 50%;
          top: 50%;
          z-index: 2;
          max-width: calc(100% - 10px);
          color: var(--_accent);
          font-size: 0.65em;
          font-weight: 700;
          font-variant-numeric: lining-nums tabular-nums;
          line-height: 1;
          overflow: hidden;
          pointer-events: none;
          text-overflow: ellipsis;
          transform: translate(-50%, -50%);
          white-space: nowrap;
        }
        .cap {
          box-sizing: border-box;
          position: absolute;
          inset: var(--knob-cap-inset);
          border: 1px solid transparent;
          border-radius: 50%;
          z-index: 1;
        }
        /* The cap's outline, on the ring's box so the two are always concentric. */
        .dial::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          background: radial-gradient(farthest-side,
            transparent calc(100% - var(--knob-cap-inset) - 1.25px),
            currentColor calc(100% - var(--knob-cap-inset) - 0.75px),
            currentColor calc(100% - var(--knob-cap-inset) - 0.25px),
            transparent calc(100% - var(--knob-cap-inset) + 0.25px));
        }
        .cap::before {
          content: "";
          position: absolute;
          left: 50%;
          top: var(--knob-indicator-inset);
          width: var(--knob-indicator-width);
          height: var(--knob-indicator-length);
          background: currentColor;
          transform: translateX(-50%);
        }
        .midi-map-label {
          position: absolute;
          inset: 0;
          display: block;
          pointer-events: none;
          z-index: 2;
        }
        .label {
          font-size: calc(0.8125em * var(--knob-scale));
          line-height: 1.2;
          text-align: center;
          overflow-wrap: anywhere;
        }
        .value {
          color: var(--_muted);
          font-size: calc(0.75em * var(--knob-scale));
          font-variant-numeric: lining-nums tabular-nums;
          min-block-size: 1.3em;
          min-inline-size: calc(var(--knob-value-editor-width, 4.5em) * var(--knob-scale));
          position: relative;
          text-align: center;
        }
        :host([editable]:not([disabled])) .value {
          cursor: text;
          padding: 1px 4px;
        }
        .value-editor {
          position: absolute;
          left: 50%;
          top: 50%;
          z-index: 4;
          width: calc(var(--knob-value-editor-width, 4.5em) * var(--knob-scale));
          border: 1px solid currentColor;
          border-radius: 0;
          background: Field;
          color: inherit;
          font: inherit;
          text-align: center;
          transform: translate(-50%, -50%);
          -webkit-user-select: text;
          user-select: text;
        }
      </style>
      <div class="knob" part="panel">
        <div class="dial" part="dial">
          <span class="ring" part="ring track fill" aria-hidden="true"></span>
          <span class="cap" part="cap"></span>
          <span class="midi-map-label" aria-hidden="true"></span>
        </div>
        <div class="label" part="label"></div>
        <div class="value" part="value"></div>
      </div>`,this.dial=this.root.querySelector(".dial"),this.cap=this.root.querySelector(".cap"),this.labelElement=this.root.querySelector(".label"),this.valueElement=this.root.querySelector(".value"),this.valueElement.addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),this.beginValueEdit()}),this.dial.addEventListener("pointerdown",()=>this.syncValueControl()),this.addEventListener("keydown",e=>{this.syncValueControl(),this.handleValueEditKey(e)})}connectedCallback(){this.connectValueControl(),this.readAttributes()}disconnectedCallback(){this.valueControl&&(this.finishValueEdit?.(!1),this.valueControl.dispose(),this.disconnectedValue=this.valueControl.value,this.valueControl=null)}attributeChangedCallback(e){this.readAttributes(e)}get value(){return this.valueControl?.value??this.disconnectedValue}set value(e){this.setValue(e,!1)}readAttributes(e=null){this.finishValueEdit?.(!1),this.name=this.getAttribute("name")||this.name,this.parameterID=this.getAttribute("parameter-id")||"",this.label=this.getAttribute("label")||this.label,this.section=this.getAttribute("section")||"",this.unit=this.getAttribute("unit")||this.unit,this.min=V(this,"min",this.min),this.max=V(this,"max",this.max),this.mid=this.hasAttribute("mid")?V(this,"mid",this.mid??this.min+(this.max-this.min)/2):null,this.curve=se(this.getAttribute("curve")),this.shape=this.hasAttribute("shape")?V(this,"shape",this.shape??1):null,this.positionStep=this.hasAttribute("position-step")?V(this,"position-step",null):null,this.step=V(this,"step",this.step),this.displayFractionDigits=this.hasAttribute("display-fraction-digits")?V(this,"display-fraction-digits",null):null,this.valueText=this.getAttribute("text")??"",this.resetValue=V(this,"reset-value",this.resetValue),this.minLabel=this.getAttribute("min-label")??"",this.maxLabel=this.getAttribute("max-label")??"",this.sweep=Math.min(360,Math.max(0,V(this,"sweep",270))),this.refresh();let t=V(this,"value",this.value);if(!this.valueControl){this.disconnectedValue=t;return}this.valueControl.configure(this.valueControlOptions(e==="value"?t:void 0)),this.valueControlConfigurationKey=this.configurationKey()}get formatValue(){return this.valueFormatter??null}set formatValue(e){this.valueFormatter=e,this.valueControl?.configure({formatValue:e?t=>e(t):!1})}valueControlOptions(e){return{parameterID:this.parameterID,parameterKind:this.parameterKind,name:this.name,label:this.label,min:this.min,max:this.max,mid:this.mid,curve:this.curve,shape:this.shape,positionStep:this.positionStep,step:this.step,...e===void 0?{}:{value:e},resetValue:this.resetValue,unit:this.unit,text:this.valueText,formatValue:this.valueFormatter?t=>this.valueFormatter(t):!1,displayFractionDigits:this.displayFractionDigits,minLabel:this.minLabel,maxLabel:this.maxLabel,disabled:this.disabled,orientation:"vertical",pointerTarget:this.dial,drag:{axis:"y",mode:"relative",distance:180,fineScale:.1,pointerLock:this.hasAttribute("pointer-lock")},draw:t=>this.refresh(t),editor:{target:this.valueElement,enabled:()=>this.editable,format:()=>this.editableValueText(),parse:t=>{if(this.parseEditText){let r=this.parseEditText(t);return{valid:Number.isFinite(r),value:r}}return{valid:t.trim()!==""&&Number.isFinite(Number(t)),value:Number(t)}},ariaLabel:()=>`Set ${this.label} value`,triggers:{click:!0,keydown:!0},onStateChange:t=>{this.isEditingValue=t},restoreFocus:()=>queueMicrotask(()=>HTMLElement.prototype.focus.call(this,{preventScroll:!0}))}}}connectValueControl(){this.valueControl||(this.valueControl=ze(this,this.valueControlOptions(this.disconnectedValue)),this.valueControlConfigurationKey=this.configurationKey())}configurationKey(){return JSON.stringify([this.parameterID,this.parameterKind,this.name,this.label,this.min,this.max,this.mid,this.curve,this.shape,this.positionStep,this.step,this.resetValue,this.unit,this.valueText,this.displayFractionDigits,this.minLabel,this.maxLabel,this.disabled,this.hasAttribute("pointer-lock")])}syncValueControl(){if(!this.valueControl)return;let e=this.configurationKey();e!==this.valueControlConfigurationKey&&(this.valueControl.configure(this.valueControlOptions()),this.valueControlConfigurationKey=e)}get editable(){return this.hasAttribute("editable")}get disabled(){return this.hasAttribute("disabled")}set disabled(e){this.toggleAttribute("disabled",!!e)}get parameterKind(){return this.getAttribute("parameter-kind")||"continuous"}setValue(e,t=!0,r="control"){if(!this.valueControl){let l=Number(e);Number.isFinite(l)&&(this.disconnectedValue=l);return}this.syncValueControl();let s=this.value;t?this.valueControl.editValue(e,r):this.valueControl.setValue(e,!1,r),this.value!==s&&(this.lastUpdateSource=r)}handleValueEditKey(e){return!this.editable||this.isEditingValue||e.metaKey||e.ctrlKey||e.altKey?!1:e.key==="Enter"?(e.preventDefault(),this.beginValueEdit(this.editableValueText(),!0),!0):/^[0-9.+-]$/u.test(e.key)?(e.preventDefault(),this.beginValueEdit(e.key,!1),!0):!1}reset(){this.syncValueControl(),this.valueControl?.reset()}editableValueText(){return this.formatEditText?String(this.formatEditText(this.value)):Pe(this.value,this.step,this.displayFractionDigits)}beginValueEdit(e=this.editableValueText(),t=!0){if(!this.valueControl)return!1;if(typeof this.valueControl.configure=="function"&&(this.syncValueControl(),this.valueControl.configure(this.valueControlOptions())),this.valueControl.beginEdit)return this.finishValueEdit=(l,c=!1)=>{this.valueControl?.finishEdit(l,c),this.valueControl?.editing||(this.finishValueEdit=null)},this.valueControl.beginEdit(e,t);this.isEditingValue=!0,this.valueControl.beginGesture();let r=document.createElement("input");r.value=e;let s=l=>{this.isEditingValue&&(this.isEditingValue=!1,this.finishValueEdit=null,l&&Number.isFinite(Number(r.value))?(this.valueControl.editValue(Number(r.value)),this.valueControl.endGesture()):this.valueControl.endGesture(!0))};return this.finishValueEdit=s,r.addEventListener("keydown",l=>{l.stopPropagation?.(),l.key==="Enter"&&s(!0),l.key==="Escape"&&s(!1)}),r.addEventListener("blur",()=>s(!0)),this.valueElement.replaceChildren(r),r.focus?.(),t&&r.select?.(),!0}refresh(e=this.valueState){if(!this.dial)return;if(e)this.valueState=e;else return;let t=e.position,r=Math.min(1,Math.max(0,t));this.dial.style.setProperty("--arc-ratio",String(r)),this.dial.style.setProperty("--sweep",`${this.sweep}deg`),this.dial.style.setProperty("--arc",`${r*this.sweep}deg`),this.cap.style.transform=`rotate(${(t-.5)*this.sweep}deg)`,this.labelElement.textContent=this.label,this.labelElement.id=this.labelID,this.isEditingValue||(this.valueElement.textContent=e.valueText),this.refreshEditableValue()}refreshEditableValue(){if(!this.editable){this.valueElement.removeAttribute("role"),this.valueElement.removeAttribute("tabindex"),this.valueElement.removeAttribute("aria-label"),this.valueElement.removeAttribute("title");return}this.valueElement.removeAttribute("role"),this.valueElement.removeAttribute("tabindex"),this.valueElement.removeAttribute("aria-label"),this.valueElement.removeAttribute("title")}};pe("compost-knob",nt);var bi=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"],gi=new Set([0,2,4,5,7,9,11]);function Ne(i){return(i%12+12)%12}function Dt(i){return gi.has(Ne(i))}function _t(i){return`${bi[Ne(i)]}${Math.floor(i/12)-1}`}function Rt(i){let[e,,t]=rt(i);return(e&240)===144&&t>0}function Ft(i){let[e,,t]=rt(i);return(e&240)===128||(e&240)===144&&t===0}function Ut(i){return rt(i)[1]}function rt(i){return typeof i=="number"?[i>>16&255,i>>8&255,i&255]:[i?.[0]??0,i?.[1]??0,i?.[2]??0]}var vi=36,yi=61,ki="KeyA KeyW KeyS KeyE KeyD KeyF KeyT KeyG KeyY KeyH KeyU KeyJ KeyK KeyO KeyL KeyP Semicolon",Ei=16,xi={start:0,naturals:3},Kt={start:5,naturals:4},at={0:0,2:1,4:2,5:3,7:4,9:5,11:6},He=i=>`${i/Ei}em`,st=class extends HTMLElement{static get observedAttributes(){return["root-note","note-count","key-map","dock","inline"]}constructor(){super(),this.naturalWidth=20,this.accidentalWidth=this.naturalWidth*.58,this.accidentalHeight=63,this.keyboardWidth=0,this.pointer={dragging:!1,note:null},this.keyNotes=new Map,this.touchNotes=new Map,this.midiNotes=new Set,this.keyElements=new Map,this.root=this.attachShadow({mode:"open"}),this.root.innerHTML=`
      <style>
        :host {
          --_accent: var(--compost-piano-accent, var(--compost-accent, AccentColor));
          --_line: var(--compost-piano-line, color-mix(in srgb, CanvasText 45%, transparent));
          --_muted: var(--compost-piano-muted, color-mix(in srgb, CanvasText 55%, transparent));
          display: block;
          box-sizing: border-box;
          overflow-x: auto;
          overflow-y: hidden;
          -webkit-user-select: none;
          user-select: none;
          -webkit-tap-highlight-color: transparent;
        }
        :host([hidden]) {
          display: none;
        }
        :host(:focus-visible) {
          outline: none;
        }
        :host([data-docked]) {
          position: fixed;
          bottom: 0;
          left: 50%;
          z-index: 10;
          width: var(--_keyboard-width);
          max-width: calc(100vw - 2em);
          transform: translateX(calc(-50% + var(--compost-piano-dock-offset, 0px)));
        }
        :host(:not([data-docked])) {
          width: 100%;
          max-width: var(--_keyboard-width);
        }
        .keys {
          position: relative;
          box-sizing: border-box;
          height: var(--compost-piano-height, 7.875em);
          color-scheme: light;
          background: #fff;
          outline-offset: -2px;
        }
        :host(:focus-visible) .keys {
          outline: 2px solid Highlight;
        }
        .key {
          position: absolute;
          top: 0;
          box-sizing: border-box;
          border: 1px solid var(--_line);
          touch-action: none;
        }
        .natural {
          bottom: 0;
          z-index: 0;
          border-right-width: 0;
          background: #fff;
        }
        .natural.last {
          border-right-width: 1px;
        }
        .accidental {
          z-index: 1;
          border-color: #111;
          border-radius: 0 0 2px 2px;
          background: #222;
        }
        .key.active {
          border-color: var(--_accent);
          background: var(--_accent);
        }
        .label {
          position: absolute;
          right: 0;
          bottom: 0.35em;
          left: 0;
          color: var(--_muted);
          font-size: 0.7em;
          line-height: 1;
          text-align: center;
          pointer-events: none;
        }
        .active .label {
          color: #fff;
        }
        @supports (color: contrast-color(red)) {
          .active .label {
            color: contrast-color(var(--_accent));
          }
        }
        .help {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          clip-path: inset(50%);
          white-space: nowrap;
        }
      </style>
      <style data-size></style>
      <div class="keys" part="keys" role="group" aria-label="Piano keyboard" aria-describedby="help"></div>
      <span class="help" id="help">Use the mapped computer keyboard keys to play notes.</span>`,this.sizeStyle=this.root.querySelector("style[data-size]"),this.keys=this.root.querySelector(".keys"),this.handlePointerDown=this.handlePointerDown.bind(this),this.handlePointerMove=this.handlePointerMove.bind(this),this.handlePointerUp=this.handlePointerUp.bind(this),this.handlePointerLeave=this.handlePointerLeave.bind(this),this.handleTouch=this.handleTouch.bind(this),this.handleKey=this.handleKey.bind(this),this.handleFocusOut=this.handleFocusOut.bind(this),this.keys.addEventListener("pointerdown",this.handlePointerDown),this.keys.addEventListener("pointermove",this.handlePointerMove),this.keys.addEventListener("pointerup",this.handlePointerUp),this.keys.addEventListener("pointercancel",this.handlePointerUp);for(let e of["touchstart","touchmove","touchend","touchcancel"])this.keys.addEventListener(e,this.handleTouch,{passive:!1});this.addEventListener("pointerleave",this.handlePointerLeave),this.addEventListener("keydown",this.handleKey),this.addEventListener("keyup",this.handleKey),this.addEventListener("focusout",this.handleFocusOut)}connectedCallback(){this.hasAttribute("role")||this.setAttribute("role","group"),this.hasAttribute("tabindex")||this.setAttribute("tabindex","0"),this.hasAttribute("aria-label")||this.setAttribute("aria-label","Piano keyboard"),this.render()}disconnectedCallback(){this.allNotesOff()}attributeChangedCallback(){this.render()}get config(){let e=X(Math.round(V(this,"root-note",vi)),0,127),t=X(Math.round(V(this,"note-count",yi)),1,128-e),r=this.getAttribute("key-map")?.trim()||ki;return{noteCount:t,rootNote:e,keyMap:r}}get docked(){return this.hasAttribute("dock")||!this.hasAttribute("inline")}isPlayableNote(e){let{rootNote:t,noteCount:r}=this.config;return Number.isInteger(e)&&e>=t&&e<t+r&&e>=0&&e<=127}isNoteActive(e){return this.isHeldByUser(e)||this.midiNotes.has(e)}handleMIDIMessage(e){let t=Ut(e);if(Rt(e))this.midiNotes.add(t);else if(Ft(e))this.midiNotes.delete(t);else return;this.showNote(t)}handleExternalMIDI(e){this.handleMIDIMessage(e)}allNotesOff(){let e=new Set([...this.keyNotes.values(),...this.touchNotes.values()]);this.pointer.note!==null&&e.add(this.pointer.note);let t=[...this.midiNotes];this.pointer={dragging:!1,note:null},this.keyNotes.clear(),this.touchNotes.clear(),this.midiNotes.clear();for(let r of e)this.showNote(r),this.emit("note-up",r);for(let r of t)this.showNote(r)}computerKeyBase(){let{rootNote:e,noteCount:t}=this.config;return Math.ceil((e+t/4)/12)*12}render(){let{rootNote:e,noteCount:t}=this.config,r=this.layoutKeys(e,t);this.keyboardWidth=r.width,this.toggleAttribute("data-docked",this.docked),this.sizeStyle.textContent=`:host { --_keyboard-width: ${He(r.width)}; }`,this.keys.style.width=He(r.width),this.keyElements.clear();let s=document.createDocumentFragment();for(let l of r.keys){let c=document.createElement("div");if(c.id=`note${l.note}`,c.dataset.note=String(l.note),c.className=l.natural?"key natural":"key accidental",l.last&&c.classList.add("last"),c.style.left=He(l.left),c.style.width=He(l.width),l.natural||(c.style.height=`${this.accidentalHeight}%`),Ne(l.note)===0){let d=document.createElement("span");d.className="label",d.part="label",d.textContent=_t(l.note),c.append(d)}this.keyElements.set(l.note,c),this.showNote(l.note,c),s.append(c)}this.keys.replaceChildren(s)}layoutKeys(e,t){let r=[];for(let d=e;d<e+t;d+=1){let p=this.keySpan(d-(e-Ne(e)));r.push({note:d,natural:Dt(d),...p})}let s=r.filter(d=>d.natural);s.length&&(s[s.length-1].last=!0);let l=Math.min(...r.map(d=>d.left)),c=Math.max(...r.map(d=>d.left+d.width));for(let d of r)d.left-=l;return{keys:r,width:c-l}}keySpan(e){let t=Math.floor(e/12),r=Ne(e),s=t*7*this.naturalWidth;if(r in at)return{left:s+at[r]*this.naturalWidth,width:this.naturalWidth};let l=r<Kt.start?xi:Kt,c=l.naturals*2-1,d=l.naturals*this.naturalWidth/c,p=(r-l.start-1)/2;return{left:s+at[l.start]*this.naturalWidth+(2*p+1.5)*d-this.accidentalWidth/2,width:this.accidentalWidth}}isHeldByUser(e){if(this.pointer.note===e)return!0;for(let t of this.keyNotes.values())if(t===e)return!0;for(let t of this.touchNotes.values())if(t===e)return!0;return!1}press(e,t,r){let s=this.isHeldByUser(r);e?e.set(t,r):this.pointer.note=r,this.showNote(r),s||this.emit("note-down",r)}release(e,t){let r=e?e.get(t):this.pointer.note;r!=null&&(e?e.delete(t):this.pointer.note=null,this.showNote(r),this.isHeldByUser(r)||this.emit("note-up",r))}emit(e,t){this.dispatchEvent(new CustomEvent(e,{bubbles:!0,composed:!0,detail:{note:t}}))}showNote(e,t=this.keyElements.get(e)){if(!t)return;let r=this.isNoteActive(e);t.classList.toggle("active",r);let s=t.classList.contains("natural")?"natural-key":"accidental-key";t.part=r?`key ${s} active-key`:`key ${s}`}noteAt(e){let t=e?.closest?.("[data-note]");if(!t||!this.keys.contains(t))return null;let r=Number(t.dataset.note);return this.isPlayableNote(r)?r:null}slide(e,t,r){(e?e.get(t):this.pointer.note)!==r&&(this.release(e,t),r!==null&&this.press(e,t,r))}handlePointerDown(e){if(e.pointerType==="touch"||e.button!==0)return;let t=this.noteAt(e.target);t!==null&&(this.focus({preventScroll:!0}),this.pointer.dragging=!0,this.slide(null,null,t))}handlePointerMove(e){if(!(e.pointerType==="touch"||!this.pointer.dragging)){if(!(e.buttons&1)){this.endPointer();return}e.preventDefault(),this.slide(null,null,this.noteAt(e.target))}}handlePointerUp(e){e.pointerType==="touch"||!this.pointer.dragging||(e.preventDefault(),this.endPointer())}handlePointerLeave(e){e.pointerType!=="touch"&&this.release(null,null)}endPointer(){this.pointer.dragging=!1,this.release(null,null)}handleTouch(e){e.cancelable&&e.preventDefault();for(let t of e.changedTouches??[]){let r=t.identifier;if(e.type==="touchstart"){let s=this.noteAt(t.target);s!==null&&this.slide(this.touchNotes,r,s)}else if(e.type==="touchmove"){if(!this.touchNotes.has(r))continue;let s=this.root.elementFromPoint(t.clientX,t.clientY);this.slide(this.touchNotes,r,this.noteAt(s))}else this.release(this.touchNotes,r)}}handleKey(e){if(e.type==="keyup"&&this.release(this.keyNotes,e.code),e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;let t=this.config.keyMap.split(/\s+/).indexOf(e.code);if(t<0||(e.preventDefault(),e.type==="keyup")||e.repeat||this.keyNotes.has(e.code))return;let r=this.computerKeyBase()+t;this.isPlayableNote(r)&&this.press(this.keyNotes,e.code,r)}handleFocusOut(e){this.contains(e.relatedTarget)||this.allNotesOff()}};pe("compost-piano",st);var wi=1,ot=class extends HTMLElement{static get observedAttributes(){return["name","parameter-id","label","section","orientation","interaction","min","max","mid","curve","shape","position-step","step","display-fraction-digits","value","text","editable","unit","reset-value","min-label","max-label","disabled"]}constructor(){super(),this.name="",this.parameterID="",this.label="Parameter",this.section="",this.min=0,this.max=1,this.mid=null,this.curve="linear",this.shape=1,this.positionStep=null,this.step=0,this.displayFractionDigits=null,this.unit="",this.valueText="",this.disconnectedValue=.5,this.resetValue=.5,this.minLabel="",this.maxLabel="",this.inputID=`compost-slider-${wi++}`,this.labelID=`${this.inputID}-label`,this.lastUpdateSource="control",this.valueControl=null,this.root=this.attachShadow({mode:"open"}),this.root.innerHTML=`
      <style>
        :host {
          --slider-track-height: 3px;
          --slider-thumb-size: 1.125em;
          --slider-label-gap: 0.75em;
          --slider-row-gap: 0.75em;
          --slider-label-size: 0.8125em;
          --slider-vertical-length: 9em;
          --slider-vertical-width: 4.5em;
          --slider-vertical-row-gap: 2px;
          --slider-percent: 0%;
          --_accent: var(--compost-accent, AccentColor);
          --_muted: color-mix(in srgb, currentColor 65%, transparent);
          --_track: color-mix(in srgb, currentColor 30%, transparent);
          display: block;
          -webkit-user-select: none;
          user-select: none;
        }
        :host(:focus-visible) {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        :host([midi-map-state~="active"]) {
          outline: 2px solid var(--_accent);
          outline-offset: 2px;
        }
        :host([midi-map-state~="active"][midi-map-state~="pulse"]) {
          outline-offset: 4px;
        }
        .panel {
          display: grid;
          gap: var(--slider-label-gap);
          font-size: var(--slider-label-size);
          position: relative;
        }
        .row { display: flex; justify-content: space-between; gap: var(--slider-row-gap); }
        output {
          color: var(--_muted);
          font-variant-numeric: lining-nums tabular-nums;
          min-block-size: 1.3em;
          min-inline-size: var(--slider-value-width, var(--slider-value-editor-width, 4.5em));
          position: relative;
          text-align: right;
        }
        :host([editable]:not([disabled])) output {
          cursor: text;
          padding: 1px 4px;
        }
        .value-editor {
          position: absolute;
          right: 0;
          top: 50%;
          z-index: 4;
          width: var(--slider-value-editor-width, 4.5em);
          border: 1px solid currentColor;
          border-radius: 0;
          background: Field;
          color: inherit;
          font: inherit;
          text-align: center;
          transform: translateY(-50%);
          -webkit-user-select: text;
          user-select: text;
        }
        .range-input {
          position: relative;
          box-sizing: border-box;
          width: 100%;
          height: var(--slider-thumb-size);
          margin: 0;
          cursor: pointer;
          touch-action: none;
        }
        .track,
        .fill {
          position: absolute;
          left: 0;
          top: calc(50% - var(--slider-track-height) / 2);
          height: var(--slider-track-height);
        }
        .track {
          width: 100%;
          background: var(--_track);
        }
        .fill {
          width: var(--slider-percent);
          background: var(--_accent);
        }
        .thumb {
          position: absolute;
          left: var(--slider-percent);
          top: 50%;
          box-sizing: border-box;
          width: 2px;
          height: var(--slider-thumb-size);
          background: currentColor;
          transform: translate(-50%, -50%);
          pointer-events: none;
        }
        :host([orientation="vertical"]) {
          display: inline-block;
          inline-size: var(--slider-vertical-width);
        }
        :host([orientation="vertical"]) .row {
          align-items: center;
          flex-direction: column;
          gap: var(--slider-vertical-row-gap);
          order: 1;
        }
        :host([orientation="vertical"]) .label,
        :host([orientation="vertical"]) output {
          box-sizing: border-box;
          inline-size: 100%;
          min-inline-size: 0;
          text-align: center;
        }
        :host([orientation="vertical"]) .range-input {
          width: var(--slider-thumb-size);
          height: var(--slider-vertical-length);
          margin-inline: auto;
        }
        :host([orientation="vertical"]) .track,
        :host([orientation="vertical"]) .fill {
          left: calc(50% - var(--slider-track-height) / 2);
          top: auto;
          bottom: 0;
          width: var(--slider-track-height);
        }
        :host([orientation="vertical"]) .track {
          height: 100%;
        }
        :host([orientation="vertical"]) .fill {
          height: var(--slider-percent);
        }
        :host([orientation="vertical"]) .thumb {
          left: 50%;
          top: calc(100% - var(--slider-percent));
          width: var(--slider-thumb-size);
          height: 2px;
        }
        :host([disabled]) .panel {
          opacity: 0.45;
        }
        :host([disabled]) .range-input,
        :host([disabled]) output {
          cursor: default;
        }
        :host([midi-map-state~="mode"][midi-map-state~="label"]) .midi-map-label::after {
          content: var(--midi-map-label);
          position: absolute;
          left: 50%;
          bottom: calc(var(--slider-thumb-size) / 2 - 2px);
          z-index: 2;
          width: min(90%, 7em);
          color: var(--_accent);
          font-size: 0.65em;
          font-weight: 700;
          font-variant-numeric: lining-nums tabular-nums;
          line-height: 1;
          overflow: hidden;
          pointer-events: none;
          text-overflow: ellipsis;
          text-align: left;
          transform: translate(-50%, 50%);
          white-space: nowrap;
        }
      </style>
      <div class="panel" part="panel">
        <span class="row" part="row"><span class="label" part="label"></span><output part="value" role="none"></output></span>
        <div class="range-input" part="input" aria-hidden="true">
          <span class="track" part="track"></span>
          <span class="fill" part="fill"></span>
          <span class="thumb" part="thumb"></span>
        </div>
        <span class="midi-map-label" aria-hidden="true"></span>
      </div>`,this.labelElement=this.root.querySelector(".label"),this.output=this.root.querySelector("output"),this.input=this.root.querySelector(".range-input"),this.input.addEventListener("pointerdown",()=>this.refreshDragDistance()),this.addEventListener("keydown",e=>{this.syncValueControl(),this.handleValueEditKey(e)}),this.output.addEventListener("click",e=>{e.preventDefault(),e.stopPropagation(),this.beginValueEdit()})}connectedCallback(){this.connectValueControl(),this.readAttributes()}disconnectedCallback(){this.valueControl&&(this.finishValueEdit?.(!1),this.valueControl.dispose(),this.disconnectedValue=this.valueControl.value,this.valueControl=null)}attributeChangedCallback(e){this.readAttributes(e)}get value(){return this.valueControl?.value??this.disconnectedValue}set value(e){this.setValue(e,!1)}readAttributes(e=null){this.finishValueEdit?.(!1),this.name=this.getAttribute("name")||this.name,this.parameterID=this.getAttribute("parameter-id")||"",this.label=this.getAttribute("label")||this.label,this.section=this.getAttribute("section")||"",this.unit=this.getAttribute("unit")||this.unit,this.min=V(this,"min",this.min),this.max=V(this,"max",this.max),this.mid=this.hasAttribute("mid")?V(this,"mid",this.mid??this.min+(this.max-this.min)/2):null,this.curve=se(this.getAttribute("curve")),this.shape=this.hasAttribute("shape")?V(this,"shape",this.shape??1):null,this.positionStep=this.hasAttribute("position-step")?V(this,"position-step",null):null,this.step=V(this,"step",this.step),this.displayFractionDigits=this.hasAttribute("display-fraction-digits")?V(this,"display-fraction-digits",null):null,this.valueText=this.getAttribute("text")??"",this.resetValue=V(this,"reset-value",this.resetValue),this.minLabel=this.getAttribute("min-label")??"",this.maxLabel=this.getAttribute("max-label")??"";let t=V(this,"value",this.value);if(!this.valueControl){this.disconnectedValue=t;return}this.valueControl.configure(this.valueControlOptions(e==="value"?t:void 0)),this.valueControlConfigurationKey=this.configurationKey()}valueControlOptions(e){return{parameterID:this.parameterID,parameterKind:this.parameterKind,name:this.name,label:this.label,min:this.min,max:this.max,mid:this.mid,curve:this.curve,shape:this.shape,positionStep:this.positionStep,step:this.step,...e===void 0?{}:{value:e},resetValue:this.resetValue,unit:this.unit,text:this.valueText,displayFractionDigits:this.displayFractionDigits,minLabel:this.minLabel,maxLabel:this.maxLabel,disabled:this.disabled,orientation:this.orientation,pointerTarget:this.input,drag:{axis:this.orientation==="vertical"?"y":"x",mode:this.interaction,distance:180,fineScale:.1},draw:t=>this.refresh(t),editor:{target:this.output,enabled:()=>this.editable,format:()=>this.editableValueText(),parse:t=>({valid:t.trim()!==""&&Number.isFinite(Number(t)),value:Number(t)}),ariaLabel:()=>`Set ${this.label} value`,triggers:{click:!0,keydown:!0},onStateChange:t=>{this.isEditingValue=t},restoreFocus:()=>queueMicrotask(()=>HTMLElement.prototype.focus?.call(this,{preventScroll:!0}))}}}connectValueControl(){this.valueControl||(this.valueControl=ze(this,this.valueControlOptions(this.disconnectedValue)),this.valueControlConfigurationKey=this.configurationKey())}configurationKey(){return JSON.stringify([this.parameterID,this.parameterKind,this.name,this.label,this.min,this.max,this.mid,this.curve,this.shape,this.positionStep,this.step,this.resetValue,this.unit,this.valueText,this.displayFractionDigits,this.minLabel,this.maxLabel,this.disabled,this.orientation,this.interaction])}syncValueControl(){if(!this.valueControl)return;let e=this.configurationKey();e!==this.valueControlConfigurationKey&&(this.valueControl.configure(this.valueControlOptions()),this.valueControlConfigurationKey=e)}refreshDragDistance(){if(!this.valueControl||this.interaction!=="relative")return;this.syncValueControl();let e=this.input.getBoundingClientRect(),t=this.orientation==="vertical"?e.height:e.width;this.valueControl.configure({drag:{distance:t||180}})}get editable(){return this.hasAttribute("editable")}get disabled(){return this.hasAttribute("disabled")}set disabled(e){this.toggleAttribute("disabled",!!e)}get parameterKind(){return this.getAttribute("parameter-kind")||"continuous"}get orientation(){return this.getAttribute("orientation")==="vertical"?"vertical":"horizontal"}get interaction(){return this.getAttribute("interaction")==="relative"?"relative":"position"}setValue(e,t=!0,r="control"){if(!this.valueControl){let l=Number(e);Number.isFinite(l)&&(this.disconnectedValue=l);return}this.syncValueControl();let s=this.value;t?this.valueControl.editValue(e,r):this.valueControl.setValue(e,!1,r),this.value!==s&&(this.lastUpdateSource=r)}reset(){this.syncValueControl(),this.valueControl?.reset()}editableValueText(){return Pe(this.value,this.step,this.displayFractionDigits)}beginValueEdit(e=this.editableValueText(),t=!0){if(!this.valueControl)return!1;if(typeof this.valueControl.configure=="function"&&(this.syncValueControl(),this.valueControl.configure(this.valueControlOptions())),this.valueControl.beginEdit)return this.finishValueEdit=(l,c=!1)=>{this.valueControl?.finishEdit(l,c),this.valueControl?.editing||(this.finishValueEdit=null)},this.valueControl.beginEdit(e,t);this.isEditingValue=!0,this.valueControl.beginGesture();let r=document.createElement("input");r.value=e;let s=l=>{this.isEditingValue&&(this.isEditingValue=!1,this.finishValueEdit=null,l&&Number.isFinite(Number(r.value))?(this.valueControl.editValue(Number(r.value)),this.valueControl.endGesture()):this.valueControl.endGesture(!0))};return this.finishValueEdit=s,r.addEventListener("keydown",l=>{l.stopPropagation?.(),l.key==="Enter"&&s(!0),l.key==="Escape"&&s(!1)}),r.addEventListener("blur",()=>s(!0)),this.output.replaceChildren(r),r.focus?.(),t&&r.select?.(),!0}handleValueEditKey(e){return!this.editable||this.isEditingValue||e.metaKey||e.ctrlKey||e.altKey?!1:e.key==="Enter"?(e.preventDefault(),this.beginValueEdit(this.editableValueText(),!0),!0):/^[0-9.+-]$/u.test(e.key)?(e.preventDefault(),this.beginValueEdit(e.key,!1),!0):!1}refresh(e=this.valueState){if(this.input){if(e)this.valueState=e;else return;this.labelElement.textContent=this.label,this.labelElement.id=this.labelID,this.isEditingValue||(this.output.textContent=e.valueText),this.style.setProperty("--slider-percent",`${e.position*100}%`),this.refreshEditableValue()}}refreshEditableValue(){this.output.removeAttribute("tabindex"),this.output.removeAttribute("aria-label"),this.output.removeAttribute("title")}getPercent(){return this.getPosition()*100}getPosition(){return this.valueState?.position??0}};pe("compost-slider",ot);var Ie=i=>i.detail;function Si(i){let e=document.createElement("div");e.className="lever",e.innerHTML=`<div class="lever-track" role="slider" aria-label="Bender"><span class="lever-slot"></span><span class="lever-thumb"></span></div>
<span class="lever-arrow" aria-hidden="true"></span><span class="under-label">BENDER</span>`;let t=e.querySelector(".lever-track"),r=e.querySelector(".lever-thumb"),s=0,l=0,c=!1,d=0,p=0,f=0,K=0,h="",v=()=>{let P=`${50+s*40}%`,$=`${72-l*44}%`;r.style.left=P,r.style.top=$},S=P=>{let $=t.getBoundingClientRect(),H=P.clientX-d,J=p-P.clientY;if(!h&&Math.hypot(H,J)>=4&&(h=Math.abs(H)>=Math.abs(J)?"x":"y"),!h)return;let le=(ge,I)=>Math.min(1,Math.max(I,ge));(P.shiftKey||h==="x")&&(s=le(f+H/$.width*2,-1)),(P.shiftKey||h==="y")&&(l=le(K+J/$.height,0)),v(),i(s,l)},M=()=>{c&&(c=!1,s=l=0,v(),i(0,0))};return t.addEventListener("pointerdown",P=>{c=!0,t.setPointerCapture(P.pointerId),d=P.clientX,p=P.clientY,f=s,K=l,h=""}),t.addEventListener("pointermove",P=>{c&&S(P)}),t.addEventListener("pointerup",M),t.addEventListener("pointercancel",M),v(),{el:e,show(P,$){c||(P==="b"?s=$:l=$,v())}}}var Ci=["TUNE","MODULATOR","VCO","SOURCE MIXER","VCF","VCA","ENV"],Ti='<svg viewBox="0 0 16 8" aria-hidden="true"><path d="M1 7V1h5v6h5V1h4" /></svg>',Ni='<svg viewBox="0 0 16 8" aria-hidden="true"><path d="M1 7L7 1v6l6-6v6" /></svg>',lt={pulse:Ti,saw:Ni},$t=i=>`<svg viewBox="0 0 16 8" aria-hidden="true"><path d="${i}" /></svg>`,Bt=100,zt={"lfo wave":[$t("M1 7L4.5 1L8 7L11.5 1L15 7"),$t("M1 7V1h7v6h7"),"RANDOM","NOISE"]},Li=`<div class="sh">
<div class="band"></div>
<div class="top"></div>
<div class="buttons">
<div class="grp grp-seq"><div class="row seq"></div><span class="bracket">SEQUENCER</span></div>
<div class="grp grp-arp"><div class="row arp"></div><span class="bracket">ARPEGGIO</span></div>
<div class="grp grp-hold"><div class="row hold"></div></div>
<div class="grp grp-patch"><div class="row patch"></div><span class="bracket">PATCH</span></div>
<span class="reach"></span>
<span class="logo">PICOH-101</span>
</div>
<div class="controllers"></div>
<div class="keys-side"><compost-piano class="keys" inline root-note="41" note-count="32" aria-label="Keyboard"></compost-piano></div>
</div>`;function Ht(i,e,t){i.innerHTML=Li;let r=o=>i.querySelector(o),s=new Map(e.map(o=>[o.key,o])),l=new Map,c=(o,m)=>t.say(`${o.name}  ${$e(o.name,Xe(o),m,o.min)}`);function d(o,m,y,k=""){let E=document.createElement("div");E.className=`ctl ${y}`,k&&(E.title=k);let T=document.createElement("small");return lt[m]?T.innerHTML=lt[m]:T.textContent=m??"",E.append(T,o),E}function p(o,m){let y={name:o.name,unit:Xe(o),min:o.min,max:o.max},k=o.control==="knob"||o.control==="selector",E=k?document.createElement("compost-knob"):document.createElement("compost-slider");k||E.setAttribute("orientation",m);let T={min:o.min,max:o.max,"reset-value":o.default,label:o.name,editable:""};o.stepped&&(T.step=1),o.log?Object.assign(T,{curve:"log",mid:o.mid}):o.stepped||(T.mid=o.mid),o.choices&&(T.text=o.choices.join("|"));for(let[A,L]of Object.entries(T))E.setAttribute(A,String(L));E.formatValue=A=>$e(o.name,y.unit,A,o.min),E.formatEditText=A=>St(o.name,y.unit,A),E.parseEditText=A=>Ct(A,y);let N=!1;return E.addEventListener("parameter-begin",()=>{N=!0,t.begin?.(o.id)}),E.addEventListener("parameter-edit",A=>{t.set(o.id,Ie(A).value),c(o,Ie(A).value)}),E.addEventListener("parameter-end",A=>{N=!1,t.set(o.id,Ie(A).value),t.end?.(o.id)}),E.value=o.default,{el:E,isHeld:()=>N,editing:()=>!!E.isEditingValue}}function f(o,{horizontal:m=!1,label:y=o.short}={}){let k=o.name,E=p(o,m?"horizontal":"vertical"),T;if(o.control==="switch"){let N=document.createElement("compost-button");N.setAttribute("mode","cycle");let A=o.choices??[];N.setAttribute("text",A.join("|")),N.setAttribute("aria-label",o.name),N.setAttribute("value",String(o.default));let L=document.createElement("span");L.className=m?"switch switch-h":"switch";let Z=document.createElement("span");Z.className="marks";let ee=A.map((F,me)=>[F,me]);m||ee.reverse();let Y=new Map;for(let[F,me]of ee){let te=document.createElement("button");te.type="button",te.tabIndex=-1,te.textContent=F,te.addEventListener("click",()=>N.setValue(me,!0,"control")),Z.append(te),Y.set(me,te)}let B=()=>{for(let[F,me]of Y)me.classList.toggle("on",F===N.value)};return N.addEventListener("parameter-edit",F=>{t.set(o.id,Ie(F).value),c(o,Ie(F).value),B()}),B(),L.append(N,Z),T=d(L,y,m?"ctl-switch-h":"ctl-switch",k),l.set(o.id,{p:o,box:T,set:F=>{N.value=F,B()}}),T}else if(o.control==="fader"){let N=document.createElement("span");N.className="fader";let A=document.createElement("span");A.className="scale",N.append(A,E.el),T=d(N,y,"ctl-fader",k)}else if(zt[o.key]){let N=document.createElement("span");N.className="dial",E.el.setAttribute("sweep",String(Bt));let A=zt[o.key];A.forEach((L,Z)=>{let ee=(Z/(A.length-1)-.5)*Bt,Y=document.createElement("i");Y.style.setProperty("--angle",`${ee}deg`);let B=document.createElement("button");B.type="button",B.tabIndex=-1,B.title=o.choices?.[Z]??"",B.className=ee>0?"right":"",B.innerHTML=L.startsWith("<svg")?L:`<span>${L}</span>`;let F=ee*Math.PI/180;B.style.left=`calc(50% + ${(Math.sin(F)*2.75).toFixed(3)}em)`,B.style.top=`calc(50% - ${(Math.cos(F)*2.75).toFixed(3)}em)`,B.addEventListener("click",()=>{E.el.value=Z,t.set(o.id,Z),c(o,Z)}),N.append(Y,B)}),N.append(E.el),T=d(N,y,`ctl-${o.control}`,k)}else T=d(E.el,y,`ctl-${o.control}`,k);return l.set(o.id,{p:o,box:T,set:N=>{E.el.value=N},isHeld:E.isHeld,editing:E.editing}),T}function K(o,m,y){let k=document.createElement("compost-button");k.setAttribute("mode","switch"),k.setAttribute("aria-label",m?`${o} / ${m}`:o),k.addEventListener("change",()=>y(k.pressed));let E=document.createElement("div");E.className="ctl ctl-button",E.innerHTML='<i class="led"></i>',E.append(k);let T=document.createElement("small");return T.innerHTML=`${o}${m?`<br><span class="second">${m}</span>`:""}`,E.append(T),{el:k,box:E}}function h(o,m,y){let k=document.createElement("compost-button");k.setAttribute("mode","trigger"),k.setAttribute("aria-label",m?`${o} / ${m}`:o);let E=document.createElement("div");E.className="ctl ctl-button",E.innerHTML='<i class="led"></i>',E.append(k);let T=document.createElement("small");T.innerHTML=`${o}${m?`<br><span class="second">${m}</span>`:""}`,E.append(T);let N=!1,A=L=>{L!==N&&(N=L,E.classList.toggle("down",L),y(L))};k.addEventListener("pointerdown",L=>{k.setPointerCapture(L.pointerId),A(!0)});for(let L of["pointerup","pointercancel","lostpointercapture"])k.addEventListener(L,()=>A(!1));return k.addEventListener("keydown",L=>{(L.key===" "||L.key==="Enter")&&!L.repeat&&A(!0)}),k.addEventListener("keyup",L=>{(L.key===" "||L.key==="Enter")&&A(!1)}),{box:E,light:L=>E.classList.toggle("lit",L)}}let v=new Map;for(let o of[...e].sort((m,y)=>m.slot-y.slot))v.has(o.section)||v.set(o.section,[]),v.get(o.section).push(o);for(let o of Ci){if(!v.has(o))continue;let m=document.createElement("section");m.className="sect",m.dataset.section=o,m.innerHTML=`<h3>${o==="TUNE"?"":o}</h3><div class="row"></div>`;for(let y of v.get(o))m.querySelector(".row").append(f(y,{label:lt[y.key]?y.key:y.short}));r(".top").append(m)}let S=r(".controllers");S.innerHTML=`
<div class="c-volume"></div>
<div class="c-portamento"></div>
<div class="c-bend"><div class="c-bend-faders"></div><span class="bracket-u" aria-hidden="true"></span><span class="under-label">BENDER</span></div>
<div class="c-lfo"></div>
<div class="c-switches"><span class="link-down" aria-hidden="true"></span></div>
<div class="c-arrow" aria-hidden="true"></div>
<div class="c-lever"></div>`;let M=(o,m,y)=>{let k=s.get(m);k&&S.querySelector(o).append(f(k,y))};M(".c-volume","volume"),M(".c-portamento","portamento"),M(".c-bend-faders","bend vco"),M(".c-bend-faders","bend vcf"),M(".c-lfo","lfo mod",{label:"LFO MOD"}),M(".c-switches","portamento mode",{horizontal:!0,label:"PORTAMENTO"}),M(".c-switches","transpose",{horizontal:!0,label:"TRANSPOSE"});let P=0,$=0,H=Si((o,m)=>{o!==P&&t.bend(P=o),m!==$&&t.mod($=m)});S.querySelector(".c-lever").append(H.el);let J="stopped",le=h("LOAD","",o=>{o&&t.sequencer("load")}),ge=h("PLAY","",o=>{o&&t.sequencer("play")});r(".seq").append(le.box,ge.box);let I=s.get("arpeggio"),z=[["DOWN",1],["U&D",2],["UP",3]].map(([o,m])=>{let y=K(o,"",k=>{let E=k?m:0;for(let T of z)T.el!==y.el&&(T.el.pressed=!1);t.set(I.id,E),c(I,E)});return r(".arp").append(y.box),{el:y.el,value:m}});l.set(I.id,{p:I,box:r(".arp"),set:o=>{for(let m of z)m.el.pressed=m.value===o}});let ue=s.get("hold"),G=!1,ve=!1,q=!1,ce=!1,de=!1,w=()=>{q=!1,t.legato(!1),a.light(G)},a=h("HOLD","LEGATO",o=>{if(o&&q)return w();if(o&&J==="loading"){ve=!0,ce=!1,t.legato(!0),a.light(!0);return}if(!o&&ve){ve=!1,ce?w():q=!0;return}o&&(G=!G,a.light(G),t.set(ue.id,G?1:0),c(ue,G?1:0))});r(".hold").append(a.box),l.set(ue.id,{p:ue,box:a.box,set:o=>{G=o>=1,a.light(G)}});let Q=h("KEY TRANSPOSE","REST",o=>{if(o&&J==="loading"&&(de=!0),de){o?t.sequencer("rest"):de=!1;return}t.keyTranspose(o),o&&t.say("KEY TRANSPOSE: press a key (the lowest C for none)")});r(".hold").append(Q.box);let W="off",he=0,Ae=["load","store"].map(o=>{let m=h(o.toUpperCase(),"",y=>{y&&t.patch(o)});return r(".patch").append(m.box),m}),R=r(".keys"),ye=o=>o.detail.note;R.addEventListener("note-down",o=>{t.noteOn(ye(o)),ce=!0,q&&w()}),R.addEventListener("note-up",o=>t.noteOff(ye(o)));let Ee=()=>{R.allNotesOff(),t.releaseNotes()};document.addEventListener("visibilitychange",()=>{document.hidden&&Ee()}),addEventListener("pagehide",Ee),addEventListener("blur",Ee);let De=matchMedia("(max-width: 700px) and (min-height: 521px)"),_e=()=>{for(let o of R.shadowRoot?.querySelectorAll("[data-note]")??[])o.part.toggle("patch",Number(o.dataset.note)===he)},Re=()=>{R.setAttribute("note-count",De.matches?"25":"32"),_e()};De.addEventListener("change",Re),Re();let xe=r(".keys-side");return new ResizeObserver(()=>{R.keyboardWidth&&(R.style.fontSize=16*xe.clientWidth/R.keyboardWidth+"px")}).observe(xe),{show(o,m,y){let k=l.get(o);!k||k.isHeld?.()||k.editing?.()||(k.set(m),y&&(c(k.p,m),k.box.classList.add("moved"),setTimeout(()=>k.box.classList.remove("moved"),60)))},wheel(o,m){H.show(o,m)},sequencer(o,m,y){let k=J;J=o,o!=="loading"&&q&&w(),le.light(o==="loading"),ge.light(o==="playing"),o==="loading"?t.say(`LOAD  ${m} step${m===1?"":"s"}`):o==="playing"?t.say(`PLAY  step ${m} of ${y}`):k!=="stopped"&&t.say(y?`Sequence: ${y} step${y===1?"":"s"}`:"No sequence")},keyTranspose(o){Q.light(o!==0),o&&t.say(`KEY TRANSPOSE  ${o>0?"+":""}${o}`)},patch(o,m){Ae[0].light(o==="load"),Ae[1].light(o==="store"),o!==W&&o!=="off"?t.say(`${o.toUpperCase()}: press a key for the patch`):m!==he&&m&&t.say(`Patch ${m-40}`),W=o,he=m,_e()},key(o,m){R.handleMIDIMessage([m?144:128,o,m?100:0])},keys(o){for(let m=0;m<128;m++){let y=o.has(m);y!==R.isNoteActive(m)&&R.handleMIDIMessage([y?144:128,m,y?100:0])}},clearKeys(){R.allNotesOff()}}}var ut=[{usbVendorId:4617,usbProductId:1}],Ge=[240,125,80,72],Mi=/picoh-101/i,qe=()=>"serial"in navigator,ct=()=>"requestMIDIAccess"in navigator;function Gt(i){return{readyState:0,transport:i,onopen:null,onmessage:null,onclose:null,onerror:null,send(){},close(){}}}function dt(i){return()=>{let e=Gt("USB serial"),t=null,r=null,s=!1,l=async()=>{if(!s){s=!0,e.readyState=3;try{await r?.cancel()}catch{}try{t?.releaseLock()}catch{}try{await i.close()}catch{}e.onclose?.()}};return e.send=c=>{e.readyState!==1||!t||t.write(new TextEncoder().encode(c+`
`)).catch(l)},e.close=()=>{l()},(async()=>{try{i.readable||await i.open({baudRate:115200}),t=i.writable.getWriter(),r=i.readable.pipeThrough(new TextDecoderStream).getReader(),e.readyState=1,e.onopen?.(),e.send("hello");let c="";for(;;){let{value:d,done:p}=await r.read();if(p)break;c+=d;let f=c.split(`
`);c=f.pop()??"";for(let K of f){let h=K.replace(/\r$/,"");h&&!h.startsWith("#")&&e.onmessage?.({data:h})}}}catch(c){console.warn("USB serial:",c.message)}l()})(),navigator.serial.addEventListener("disconnect",c=>{c.target===i&&l()}),e}}function qt(i){return()=>{let e=Gt("USB MIDI"),t=p=>[...p.values()].find(f=>Mi.test(f.name??"")&&f.state==="connected")??null,r=null,s=null,l=0,c=()=>{e.readyState!==3&&(e.readyState=3,clearInterval(l),r&&(r.onmidimessage=null),e.onclose?.())},d=p=>s?.send([...Ge,...[...p].map(f=>f.charCodeAt(0)&127),247]);return e.send=p=>{e.readyState===1&&d(p)},e.close=c,queueMicrotask(()=>{if(r=t(i.inputs),s=t(i.outputs),!r||!s)return c();r.onmidimessage=p=>{let f=p.data;!f||f.length<Ge.length+1||Ge.some((K,h)=>f[h]!==K)||e.onmessage?.({data:String.fromCharCode(...f.slice(Ge.length,f.length-1))})},e.readyState=1,e.onopen?.(),d("hello"),l=setInterval(()=>d("ping"),2e3)}),i.addEventListener("statechange",p=>{let f=p.port;f?.state==="disconnected"&&(f===r||f===s)&&c()}),e}}var Wt=new URLSearchParams(location.search),Xt=Wt.get("pico")||Wt.get("host"),bt=!!window.__picohApp,gt=!!window.__picohPlugin,Ai=gt?(await import("./bridge.js")).bridgeSocket():bt?()=>window.__picohApp.openSocket():void 0,O=i=>document.getElementById(i),We=new Set;function jt(i){i==="system"?document.documentElement.removeAttribute("data-theme"):document.documentElement.dataset.theme=i;for(let e of document.querySelectorAll("[data-theme-choice]"))e.setAttribute("aria-pressed",String(e.dataset.themeChoice===i));try{localStorage.setItem("theme",i)}catch{}}for(let i of document.querySelectorAll("[data-theme-choice]"))i.addEventListener("click",()=>jt(i.dataset.themeChoice??"system"));var Jt="system";try{Jt=localStorage.getItem("theme")||"system"}catch{}jt(Jt);var D=new Ke({value:(i,e)=>be.show(i,e,performance.now()-D.openedAt>500),wheel:(i,e)=>be.wheel(i,e),sequencer:(i,e,t)=>be.sequencer(i,e,t),keyTranspose:i=>be.keyTranspose(i),patch:(i,e)=>be.patch(i,e),key:(i,e)=>be.key(i,e),keys:i=>be.keys(i),load:Vi},{host:Xt,openSocket:Ai}),be=Ht(O("instrument"),Ue,{say:i=>{let e=document.getElementById("readout");e&&(e.textContent=i)},set:(i,e)=>D.set(i,e),begin:i=>D.gesture(i,!0),end:i=>D.gesture(i,!1),bend:i=>D.bend(i),mod:i=>D.mod(i),sequencer:i=>D.sequencer(i),legato:i=>D.legato(i),keyTranspose:i=>D.keyTranspose(i),patch:i=>D.patch(i),noteOn(i){We.add(i),D.noteOn(i,.8)},noteOff(i){We.delete(i)&&D.noteOff(i)},releaseNotes(){for(let i of[...We])this.noteOff(i)}}),Me="transport";async function ht(i,e){try{if(i==="serial"){let r=(await navigator.serial.getPorts()).find(s=>ut.some(l=>s.getInfo().usbVendorId===l.usbVendorId&&s.getInfo().usbProductId===l.usbProductId))??(e?await navigator.serial.requestPort({filters:ut}):null);if(!r)return;D.use(dt(r))}else D.use(qt(await navigator.requestMIDIAccess({sysex:!0})));localStorage.setItem(Me,i)}catch(t){e&&(O("readout").textContent=`USB: ${t.message}`)}vt()}function Pi(){localStorage.removeItem(Me),D.use(null),vt()}function vt(){let i=localStorage.getItem(Me);O("usb-serial").setAttribute("aria-pressed",String(i==="serial")),O("usb-midi").setAttribute("aria-pressed",String(i==="midi")),O("usb-off").hidden=!i}if(!bt&&!gt&&isSecureContext&&(qe()||ct())){document.querySelector(".usb").hidden=!1,O("usb-serial").hidden=!qe(),O("usb-midi").hidden=!ct(),O("usb-serial").onclick=()=>ht("serial",!0),O("usb-midi").onclick=()=>ht("midi",!0),O("usb-off").onclick=Pi;let i=localStorage.getItem(Me);i&&ht(i,!1),qe()&&navigator.serial.addEventListener("connect",e=>{localStorage.getItem(Me)==="serial"&&D.use(dt(e.target))}),vt()}function Vi(i,e,t){O("load-fill").style.width=`${Math.min(100,i)}%`,O("load-peak").style.left=`${Math.min(99.5,e)}%`,O("load").textContent=`audio ${i.toFixed(0)}% \xB7 busiest ${e.toFixed(0)}%${t?` \xB7 ${t} late`:""}`,document.querySelector("footer").classList.toggle("hot",e>90||t>0)}var mt=i=>Math.round((performance.now()-i)/1e3),Le=0,pt=0,ft=0;function Yt(){let i=D.down,e=D.everConnected;i&&e&&!Le&&(Le=D.lastReply,be.clearKeys(),We.clear()),!i&&Le&&(ft=mt(Le),pt=performance.now()+4e3,Le=0);let t=(l,c)=>{O("link").className=`link-${c}`,O("link-text").textContent=l;let d=document.querySelector(".reach");d&&(d.innerHTML=`<span class="link-${c}"><i class="dot"></i>${l}</span><span>${O("device").textContent}</span>`)};i&&!e?t(D.failures?"not reached yet":"connecting","wait"):i?t(`no reply \xB7 ${mt(D.lastReply)} s`,"down"):performance.now()<pt?t(`back after ${ft} s`,"online"):t("online","online");let r=D.transport;O("device").textContent=r?`Pico over ${r} \xB7 ${i?"not answering":"48 kHz"}`:`${Xt||location.host||"picoh-101"} \xB7 ${i?"not answering":"48 kHz"}`,document.body.classList.toggle("down",i&&e),document.querySelector("footer").classList.toggle("idle",i);let s=O("notice");if(i&&(e||D.failures>=3)){let l=mt(Le||performance.now());if(s.className="notice",O("notice-title").textContent="Can\u2019t reach the synth",bt){O("notice-title").textContent="Plug in the Pico",O("notice-detail").textContent="Connect it with a USB cable. The app finds it by itself, no need to do anything else.",s.hidden=!1;return}if(localStorage.getItem(Me)){O("notice-title").textContent="Can\u2019t reach the Pico over USB",O("notice-detail").textContent="Is it plugged in? Still trying, no need to reload.",s.hidden=!1;return}O("notice-detail").textContent=(e?`No answer for ${l} s. `:"")+"Still trying, no need to reload."+(l>15||!e?" Is this device still on the synth\u2019s Wi-Fi? On its own network that is picoh-101, page at http://192.168.4.1/.":""),s.hidden=!1}else performance.now()<pt?(s.className="notice back",O("notice-title").textContent=`Back after ${ft} s`,O("notice-detail").textContent="Every control shows the synth\u2019s settings again.",s.hidden=!1):s.hidden=!0}if(gt){let i=()=>{document.body.style.transform=`scale(${Math.min(innerWidth/1180,innerHeight/644)})`};addEventListener("resize",i),i()}else O("notice-retry").onclick=()=>D.reconnectNow(),setInterval(Yt,500),Yt();
