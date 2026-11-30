var j=globalThis,F=j.ShadowRoot&&(j.ShadyCSS===void 0||j.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Y=Symbol(),pt=new WeakMap,R=class{constructor(e,t,r){if(this._$cssResult$=!0,r!==Y)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(F&&e===void 0){let r=t!==void 0&&t.length===1;r&&(e=pt.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),r&&pt.set(t,e))}return e}toString(){return this.cssText}},mt=s=>new R(typeof s=="string"?s:s+"",void 0,Y),v=(s,...e)=>{let t=s.length===1?s[0]:e.reduce((r,i,n)=>r+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+s[n+1],s[0]);return new R(t,s,Y)},ft=(s,e)=>{if(F)s.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let r=document.createElement("style"),i=j.litNonce;i!==void 0&&r.setAttribute("nonce",i),r.textContent=t.cssText,s.appendChild(r)}},J=F?s=>s:s=>s instanceof CSSStyleSheet?(e=>{let t="";for(let r of e.cssRules)t+=r.cssText;return mt(t)})(s):s;var{is:zt,defineProperty:Dt,getOwnPropertyDescriptor:Bt,getOwnPropertyNames:Ht,getOwnPropertySymbols:Ut,getPrototypeOf:jt}=Object,V=globalThis,gt=V.trustedTypes,Ft=gt?gt.emptyScript:"",Vt=V.reactiveElementPolyfillSupport,P=(s,e)=>s,X={toAttribute(s,e){switch(e){case Boolean:s=s?Ft:null;break;case Object:case Array:s=s==null?s:JSON.stringify(s)}return s},fromAttribute(s,e){let t=s;switch(e){case Boolean:t=s!==null;break;case Number:t=s===null?null:Number(s);break;case Object:case Array:try{t=JSON.parse(s)}catch{t=null}}return t}},bt=(s,e)=>!zt(s,e),yt={attribute:!0,type:String,converter:X,reflect:!1,useDefault:!1,hasChanged:bt};Symbol.metadata??=Symbol("metadata"),V.litPropertyMetadata??=new WeakMap;var x=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=yt){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let r=Symbol(),i=this.getPropertyDescriptor(e,r,t);i!==void 0&&Dt(this.prototype,e,i)}}static getPropertyDescriptor(e,t,r){let{get:i,set:n}=Bt(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:i,set(o){let l=i?.call(this);n?.call(this,o),this.requestUpdate(e,l,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??yt}static _$Ei(){if(this.hasOwnProperty(P("elementProperties")))return;let e=jt(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(P("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(P("properties"))){let t=this.properties,r=[...Ht(t),...Ut(t)];for(let i of r)this.createProperty(i,t[i])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[r,i]of t)this.elementProperties.set(r,i)}this._$Eh=new Map;for(let[t,r]of this.elementProperties){let i=this._$Eu(t,r);i!==void 0&&this._$Eh.set(i,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let r=new Set(e.flat(1/0).reverse());for(let i of r)t.unshift(J(i))}else e!==void 0&&t.push(J(e));return t}static _$Eu(e,t){let r=t.attribute;return r===!1?void 0:typeof r=="string"?r:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let r of t.keys())this.hasOwnProperty(r)&&(e.set(r,this[r]),delete this[r]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return ft(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,r){this._$AK(e,r)}_$ET(e,t){let r=this.constructor.elementProperties.get(e),i=this.constructor._$Eu(e,r);if(i!==void 0&&r.reflect===!0){let n=(r.converter?.toAttribute!==void 0?r.converter:X).toAttribute(t,r.type);this._$Em=e,n==null?this.removeAttribute(i):this.setAttribute(i,n),this._$Em=null}}_$AK(e,t){let r=this.constructor,i=r._$Eh.get(e);if(i!==void 0&&this._$Em!==i){let n=r.getPropertyOptions(i),o=typeof n.converter=="function"?{fromAttribute:n.converter}:n.converter?.fromAttribute!==void 0?n.converter:X;this._$Em=i;let l=o.fromAttribute(t,n.type);this[i]=l??this._$Ej?.get(i)??l,this._$Em=null}}requestUpdate(e,t,r,i=!1,n){if(e!==void 0){let o=this.constructor;if(i===!1&&(n=this[e]),r??=o.getPropertyOptions(e),!((r.hasChanged??bt)(n,t)||r.useDefault&&r.reflect&&n===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,r))))return;this.C(e,t,r)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:r,reflect:i,wrapped:n},o){r&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),n!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||r||(t=void 0),this._$AL.set(e,t)),i===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,n]of this._$Ep)this[i]=n;this._$Ep=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[i,n]of r){let{wrapped:o}=n,l=this[i];o!==!0||this._$AL.has(i)||l===void 0||this.C(i,void 0,n,l)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(r=>r.hostUpdate?.()),this.update(t)):this._$EM()}catch(r){throw e=!1,this._$EM(),r}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};x.elementStyles=[],x.shadowRootOptions={mode:"open"},x[P("elementProperties")]=new Map,x[P("finalized")]=new Map,Vt?.({ReactiveElement:x}),(V.reactiveElementVersions??=[]).push("2.1.2");var nt=globalThis,vt=s=>s,K=nt.trustedTypes,xt=K?K.createPolicy("lit-html",{createHTML:s=>s}):void 0,Ct="$lit$",$=`lit$${Math.random().toFixed(9).slice(2)}$`,At="?"+$,Kt=`<${At}>`,k=document,O=()=>k.createComment(""),T=s=>s===null||typeof s!="object"&&typeof s!="function",ot=Array.isArray,Wt=s=>ot(s)||typeof s?.[Symbol.iterator]=="function",Z=`[ 	
\f\r]`,M=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,$t=/-->/g,_t=/>/g,_=RegExp(`>|${Z}(?:([^\\s"'>=/]+)(${Z}*=${Z}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),wt=/'/g,kt=/"/g,Et=/^(?:script|style|textarea|title)$/i,at=s=>(e,...t)=>({_$litType$:s,strings:e,values:t}),a=at(1),pe=at(2),me=at(3),S=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),St=new WeakMap,w=k.createTreeWalker(k,129);function qt(s,e){if(!ot(s)||!s.hasOwnProperty("raw"))throw Error("invalid template strings array");return xt!==void 0?xt.createHTML(e):e}var Qt=(s,e)=>{let t=s.length-1,r=[],i,n=e===2?"<svg>":e===3?"<math>":"",o=M;for(let l=0;l<t;l++){let d=s[l],p,h,u=-1,f=0;for(;f<d.length&&(o.lastIndex=f,h=o.exec(d),h!==null);)f=o.lastIndex,o===M?h[1]==="!--"?o=$t:h[1]!==void 0?o=_t:h[2]!==void 0?(Et.test(h[2])&&(i=RegExp("</"+h[2],"g")),o=_):h[3]!==void 0&&(o=_):o===_?h[0]===">"?(o=i??M,u=-1):h[1]===void 0?u=-2:(u=o.lastIndex-h[2].length,p=h[1],o=h[3]===void 0?_:h[3]==='"'?kt:wt):o===kt||o===wt?o=_:o===$t||o===_t?o=M:(o=_,i=void 0);let g=o===_&&s[l+1].startsWith("/>")?" ":"";n+=o===M?d+Kt:u>=0?(r.push(p),d.slice(0,u)+Ct+d.slice(u)+$+g):d+$+(u===-2?l:g)}return[qt(s,n+(s[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),r]},I=class s{constructor({strings:e,_$litType$:t},r){let i;this.parts=[];let n=0,o=0,l=e.length-1,d=this.parts,[p,h]=Qt(e,t);if(this.el=s.createElement(p,r),w.currentNode=this.el.content,t===2||t===3){let u=this.el.content.firstChild;u.replaceWith(...u.childNodes)}for(;(i=w.nextNode())!==null&&d.length<l;){if(i.nodeType===1){if(i.hasAttributes())for(let u of i.getAttributeNames())if(u.endsWith(Ct)){let f=h[o++],g=i.getAttribute(u).split($),b=/([.?@])?(.*)/.exec(f);d.push({type:1,index:n,name:b[2],strings:g,ctor:b[1]==="."?et:b[1]==="?"?rt:b[1]==="@"?it:A}),i.removeAttribute(u)}else u.startsWith($)&&(d.push({type:6,index:n}),i.removeAttribute(u));if(Et.test(i.tagName)){let u=i.textContent.split($),f=u.length-1;if(f>0){i.textContent=K?K.emptyScript:"";for(let g=0;g<f;g++)i.append(u[g],O()),w.nextNode(),d.push({type:2,index:++n});i.append(u[f],O())}}}else if(i.nodeType===8)if(i.data===At)d.push({type:2,index:n});else{let u=-1;for(;(u=i.data.indexOf($,u+1))!==-1;)d.push({type:7,index:n}),u+=$.length-1}n++}}static createElement(e,t){let r=k.createElement("template");return r.innerHTML=e,r}};function C(s,e,t=s,r){if(e===S)return e;let i=r!==void 0?t._$Co?.[r]:t._$Cl,n=T(e)?void 0:e._$litDirective$;return i?.constructor!==n&&(i?._$AO?.(!1),n===void 0?i=void 0:(i=new n(s),i._$AT(s,t,r)),r!==void 0?(t._$Co??=[])[r]=i:t._$Cl=i),i!==void 0&&(e=C(s,i._$AS(s,e.values),i,r)),e}var tt=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:r}=this._$AD,i=(e?.creationScope??k).importNode(t,!0);w.currentNode=i;let n=w.nextNode(),o=0,l=0,d=r[0];for(;d!==void 0;){if(o===d.index){let p;d.type===2?p=new L(n,n.nextSibling,this,e):d.type===1?p=new d.ctor(n,d.name,d.strings,this,e):d.type===6&&(p=new st(n,this,e)),this._$AV.push(p),d=r[++l]}o!==d?.index&&(n=w.nextNode(),o++)}return w.currentNode=k,i}p(e){let t=0;for(let r of this._$AV)r!==void 0&&(r.strings!==void 0?(r._$AI(e,r,t),t+=r.strings.length-2):r._$AI(e[t])),t++}},L=class s{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,r,i){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=r,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=C(this,e,t),T(e)?e===c||e==null||e===""?(this._$AH!==c&&this._$AR(),this._$AH=c):e!==this._$AH&&e!==S&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):Wt(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==c&&T(this._$AH)?this._$AA.nextSibling.data=e:this.T(k.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:r}=e,i=typeof r=="number"?this._$AC(e):(r.el===void 0&&(r.el=I.createElement(qt(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===i)this._$AH.p(t);else{let n=new tt(i,this),o=n.u(this.options);n.p(t),this.T(o),this._$AH=n}}_$AC(e){let t=St.get(e.strings);return t===void 0&&St.set(e.strings,t=new I(e)),t}k(e){ot(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,r,i=0;for(let n of e)i===t.length?t.push(r=new s(this.O(O()),this.O(O()),this,this.options)):r=t[i],r._$AI(n),i++;i<t.length&&(this._$AR(r&&r._$AB.nextSibling,i),t.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let r=vt(e).nextSibling;vt(e).remove(),e=r}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},A=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,r,i,n){this.type=1,this._$AH=c,this._$AN=void 0,this.element=e,this.name=t,this._$AM=i,this.options=n,r.length>2||r[0]!==""||r[1]!==""?(this._$AH=Array(r.length-1).fill(new String),this.strings=r):this._$AH=c}_$AI(e,t=this,r,i){let n=this.strings,o=!1;if(n===void 0)e=C(this,e,t,0),o=!T(e)||e!==this._$AH&&e!==S,o&&(this._$AH=e);else{let l=e,d,p;for(e=n[0],d=0;d<n.length-1;d++)p=C(this,l[r+d],t,d),p===S&&(p=this._$AH[d]),o||=!T(p)||p!==this._$AH[d],p===c?e=c:e!==c&&(e+=(p??"")+n[d+1]),this._$AH[d]=p}o&&!i&&this.j(e)}j(e){e===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},et=class extends A{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===c?void 0:e}},rt=class extends A{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==c)}},it=class extends A{constructor(e,t,r,i,n){super(e,t,r,i,n),this.type=5}_$AI(e,t=this){if((e=C(this,e,t,0)??c)===S)return;let r=this._$AH,i=e===c&&r!==c||e.capture!==r.capture||e.once!==r.once||e.passive!==r.passive,n=e!==c&&(r===c||i);i&&this.element.removeEventListener(this.name,this,r),n&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},st=class{constructor(e,t,r){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=r}get _$AU(){return this._$AM._$AU}_$AI(e){C(this,e)}};var Gt=nt.litHtmlPolyfillSupport;Gt?.(I,L),(nt.litHtmlVersions??=[]).push("3.3.3");var Rt=(s,e,t)=>{let r=t?.renderBefore??e,i=r._$litPart$;if(i===void 0){let n=t?.renderBefore??null;r._$litPart$=i=new L(e.insertBefore(O(),n),n,void 0,t??{})}return i._$AI(s),i};var ct=globalThis,m=class extends x{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=Rt(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return S}};m._$litElement$=!0,m.finalized=!0,ct.litElementHydrateSupport?.({LitElement:m});var Yt=ct.litElementPolyfillSupport;Yt?.({LitElement:m});(ct.litElementVersions??=[]).push("4.2.2");var dt=["ean_13","ean_8","upc_a","upc_e"];async function Pt(s){let e=globalThis.BarcodeDetector;if(e?.getSupportedFormats)try{let r=await e.getSupportedFormats();if(dt.every(i=>r.includes(i)))return new e({formats:[...dt]})}catch{}let t=await import("./chunks/ponyfill-H3WXH5GU.js");return t.prepareZXingModule({overrides:{locateFile:(r,i)=>r.endsWith(".wasm")?s:i+r}}),new t.BarcodeDetector({formats:[...dt]})}var Jt=200,Xt=3e3,N=class extends m{constructor(){super(...arguments);this.wasmUrl="";this.error="";this.cameras=[];this.cameraId="";this.busy=!1;this.lastCode="";this.lastAt=0}connectedCallback(){super.connectedCallback(),this.start()}disconnectedCallback(){super.disconnectedCallback(),this.stop()}async start(t){if(this.stopStream(),this.error="",!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){this.error="The camera needs a secure (https) connection, for example Home Assistant Cloud. Type the barcode instead.";return}try{this.stream=await navigator.mediaDevices.getUserMedia({audio:!1,video:t?{deviceId:{exact:t}}:{facingMode:{ideal:"environment"},width:{ideal:1280}}})}catch(n){this.error=`Can't open the camera: ${n.message||n}. Check the camera permission.`;return}await this.updateComplete;let r=this.renderRoot.querySelector("video");if(!r)return;r.srcObject=this.stream,await r.play().catch(()=>{});let i=this.stream.getVideoTracks()[0];this.cameraId=i?.getSettings().deviceId??"";try{let n=await navigator.mediaDevices.enumerateDevices();this.cameras=n.filter(o=>o.kind==="videoinput")}catch{this.cameras=[]}try{this.detector??=await Pt(this.wasmUrl)}catch(n){this.error=`Barcode reader failed to load: ${n.message||n}`;return}this.timer=window.setInterval(()=>{this.tick(r)},Jt)}async tick(t){if(!(this.busy||!this.detector||t.readyState<2)){this.busy=!0;try{let i=(await this.detector.detect(t))[0]?.rawValue,n=Date.now();i&&(i!==this.lastCode||n-this.lastAt>Xt)&&(this.lastCode=i,this.lastAt=n,navigator.vibrate?.(60),this.onCode?.(i))}catch{}finally{this.busy=!1}}}stopStream(){this.timer!==void 0&&window.clearInterval(this.timer),this.timer=void 0,this.stream?.getTracks().forEach(t=>t.stop()),this.stream=void 0}stop(){this.stopStream()}close(){this.stop(),this.onClose?.()}render(){return a`
      <video playsinline muted></video>
      ${this.error?c:a`<div class="frame"></div>`}
      <div class="top">
        <button @click=${this.close} aria-label="Close scanner">✕ Done</button>
        ${this.cameras.length>1?a`<select
              aria-label="Camera"
              .value=${this.cameraId}
              @change=${t=>this.start(t.target.value)}
            >
              ${this.cameras.map((t,r)=>a`<option value=${t.deviceId} ?selected=${t.deviceId===this.cameraId}>
                    ${t.label||`Camera ${r+1}`}
                  </option>`)}
            </select>`:c}
      </div>
      <div class="bottom">
        ${this.error?a`<div class="msg error" role="alert">${this.error}</div>`:this.message?a`<div class="msg ${this.message.tone}" role="status">${this.message.text}</div>`:a`<div class="hint">Aim at the barcode. Keep scanning; tap Done when finished.</div>`}
      </div>
    `}};N.properties={message:{attribute:!1},error:{state:!0},cameras:{state:!0},cameraId:{state:!0}},N.styles=v`
    :host {
      position: fixed;
      inset: 0;
      z-index: 10000;
      background: #000;
      color: #fff;
      display: flex;
      flex-direction: column;
      font-family: var(--ha-font-family-body, Roboto, sans-serif);
    }
    video {
      flex: 1;
      width: 100%;
      min-height: 0;
      object-fit: cover;
    }
    .frame {
      position: absolute;
      left: 10%;
      right: 10%;
      top: 35%;
      height: 22%;
      border: 2px solid rgba(255, 255, 255, 0.85);
      border-radius: 12px;
      pointer-events: none;
      box-shadow: 0 0 0 100vmax rgba(0, 0, 0, 0.35);
    }
    .top,
    .bottom {
      position: absolute;
      left: 0;
      right: 0;
      padding: 12px 16px;
      padding-top: max(12px, env(safe-area-inset-top));
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .top {
      top: 0;
      justify-content: space-between;
    }
    .bottom {
      bottom: 0;
      padding-bottom: max(16px, env(safe-area-inset-bottom));
      flex-direction: column;
      align-items: stretch;
    }
    button,
    select {
      font: inherit;
      color: #fff;
      background: rgba(0, 0, 0, 0.55);
      border: 1px solid rgba(255, 255, 255, 0.5);
      border-radius: 20px;
      padding: 8px 14px;
      min-height: 40px;
    }
    .msg {
      background: rgba(0, 0, 0, 0.7);
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 15px;
      line-height: 1.35;
    }
    .msg.success {
      border-left: 4px solid #43a047;
    }
    .msg.info {
      border-left: 4px solid #1e88e5;
    }
    .msg.warning {
      border-left: 4px solid #fb8c00;
    }
    .msg.error {
      border-left: 4px solid #e53935;
    }
    .hint {
      opacity: 0.8;
      font-size: 13px;
      text-align: center;
    }
  `;customElements.get("kroger-restock-camera")||customElements.define("kroger-restock-camera",N);function Zt(s,e){if(!s.length)return null;let t=s.map(({candidate:l,quantity:d})=>`${d} \xD7 ${l.size||l.name}`).join(" + "),r=!!e&&s.every(({candidate:l})=>typeof l.per_package=="number");if(!e||!r)return{text:`Selected ${t}`,tone:"plain"};let i=s.reduce((l,{candidate:d,quantity:p})=>l+p*d.per_package,0),n=e.text.replace(/^[\d.,\s/]+/,"")||e.unit,o=l=>`${Math.round(l*100)/100}`;return{text:`Selected ${t} = ${o(i)} ${n} \xB7 need ${o(e.amount)}`,tone:i+1e-9>=e.amount?"ok":"short"}}var z=5,te=4e3;function ee(s){return!("price"in s)&&!("image_url"in s)&&!("aisle"in s)}function re(s){return typeof s=="number"?`$${s.toFixed(2)}`:""}var D=class extends m{constructor(){super(...arguments);this.results=[];this.picks={};this.known={};this.touched=!1;this.query="";this.busy=!1;this.error="";this.searched=!1;this.confirmRemove=!1;this.brokenImages=new Set;this.keyHandler=t=>{t.key==="Escape"&&this.close()}}get recommended(){return this.results.find(t=>t.recommended&&t.in_stock!==!1)}get multi(){return!!this.item.tandoor}get picked(){return Object.entries(this.picks).filter(([,t])=>t>0).map(([t,r])=>({candidate:this.known[t],quantity:r})).filter(t=>t.candidate)}quantityOf(t){return this.picks[t.product_id]??0}select(t){this.quantityOf(t)||this.setQuantity(t,this.multi?1:Math.max(1,this.item.quantity||1),!1)}setQuantity(t,r,i=!0){let n=Math.min(99,Math.max(0,r));this.known[t.product_id]=t,this.picks=!this.multi&&n>0?{[t.product_id]:n}:{...this.picks,[t.product_id]:n},i&&(this.touched=!0)}connectedCallback(){super.connectedCallback(),this.results=(this.item.candidates??[]).slice(0,z);for(let r of this.results)this.known[r.product_id]=r;let t=this.item.tandoor?.usual?.picks??[];if(t.length){let r=new Set(t.map(i=>i.product_id));this.results=[...t,...this.results.filter(i=>!r.has(i.product_id))];for(let i of t)this.known[i.product_id]=i;this.picks=Object.fromEntries(t.map(i=>[i.product_id,Math.max(1,i.quantity??1)])),this.touched=!0}else this.recommended&&(this.picks={[this.recommended.product_id]:Math.max(1,this.item.quantity||1)});this.query=this.item.status==="unmatched"&&/^\d+$/.test(this.item.name)?"":this.item.name,document.addEventListener("keydown",this.keyHandler)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("keydown",this.keyHandler),window.clearTimeout(this.confirmTimer)}firstUpdated(){this.results.length?this.query.trim()&&this.results.some(ee)&&this.refreshStale():this.renderRoot.querySelector("input")?.focus()}async refreshStale(){this.busy=!0;try{let r=((await this.callService("search_products",{query:this.query.trim(),limit:z})).products??[]).slice(0,z);r.length&&this.isConnected&&(this.results=r)}catch{}finally{this.busy=!1}}imageFailed(t){this.brokenImages=new Set([...this.brokenImages,t])}close(){this.remove(),this.onClose?.()}finish(){this.remove()}skip(){this.remove(),this.onSkip?.()}async search(){let t=this.query.trim();if(!(!t||this.busy)){this.busy=!0,this.error="";try{let r={query:t,limit:z};this.item.tandoor&&(r.item_id=this.item.item_id);let i=await this.callService("search_products",r);this.results=(i.products??[]).slice(0,z),this.searched=!0}catch(r){this.error=r?.message||String(r)}finally{this.busy=!1}}}async pick(t){this.quantityOf(t)||this.setQuantity(t,1,!1),this.multi&&(this.picks={[t.product_id]:this.quantityOf(t)}),await this.confirm()}async confirm(){let t=this.picked;if(!(this.busy||!t.length)){this.busy=!0,this.error="";try{let r;if(t.length===1){let i={item_id:this.item.item_id,product_id:t[0].candidate.product_id};(this.touched||!this.multi)&&(i.quantity=t[0].quantity),r=await this.callService("resolve_item",i)}else r=await this.callService("choose_products",{item_id:this.item.item_id,picks:t.map(i=>({product_id:i.candidate.product_id,quantity:i.quantity}))});this.finish(),this.onDone?.(r,"resolve")}catch(r){this.error=r?.message||String(r)}finally{this.busy=!1}}}async removeItem(){if(!this.confirmRemove){this.confirmRemove=!0,window.clearTimeout(this.confirmTimer),this.confirmTimer=window.setTimeout(()=>this.confirmRemove=!1,te);return}this.busy=!0;try{let t=await this.callService("set_quantity",{item_id:this.item.item_id,quantity:0});this.finish(),this.onDone?.(t,"remove")}catch(t){this.error=t?.message||String(t)}finally{this.busy=!1}}renderSummary(){let t=this.item.tandoor,r=Zt(this.picked,t?.need);return a`
      ${t?.order?a`<div class="qty-line">${t.order}</div>`:c}
      ${t?.usual?a`<div class="usual">${t.usual.text}</div>`:c}
      ${r?a`<div class="total ${r.tone}" role="status">${r.text}</div>`:c}
    `}render(){let t=this.item;return a`
      <div class="backdrop" @click=${this.close}></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="title">
        <header>
          <div>
            <h2 id="title">
              Pick the right product${this.progress&&this.progress.total>1?a`<span class="progress">${this.progress.index} of ${this.progress.total}</span>`:c}
            </h2>
            <div class="for">
              for “${t.name}”${t.quantity>1&&!t.tandoor?a` ×${t.quantity}`:c}
            </div>
            ${this.renderSummary()}
          </div>
          <button class="close" @click=${this.close} aria-label="Close">✕</button>
        </header>
        <form
          class="search"
          @submit=${r=>{r.preventDefault(),this.search()}}
        >
          <input
            type="search"
            enterkeyhint="search"
            autocomplete="off"
            .value=${this.query}
            @input=${r=>this.query=r.target.value}
            placeholder="Search by name, e.g. 2% milk"
            aria-label="Search products"
          />
          <button type="submit" ?disabled=${!this.query.trim()||this.busy}>Search</button>
        </form>
        ${this.error?a`<div class="error" role="alert">${this.error}</div>`:c}
        <div class="list" aria-busy=${this.busy?"true":"false"}>
          ${this.results.length?this.results.map(r=>this.renderMatch(r)):a`<div class="empty">
                ${this.searched?"No products found. Try other words.":t.status==="unmatched"?"This barcode isn't in the Kroger catalog. Search by name to pick the product.":"No matches yet. Search by name."}
              </div>`}
        </div>
        <div class="confirm-row">
          <button class="use" @click=${this.confirm} ?disabled=${this.busy||!this.picked.length}>
            ${this.addLabel()}
          </button>
        </div>
        <footer>
          <button class="remove ${this.confirmRemove?"confirm":""}" @click=${this.removeItem} ?disabled=${this.busy}>
            ${this.confirmRemove?"Tap again to remove":"Remove item"}
          </button>
          <span class="right">
            ${this.progress&&this.progress.index<this.progress.total?a`<button class="skip" @click=${this.skip} ?disabled=${this.busy}>Skip</button>`:c}
            <button class="cancel" @click=${this.close}>${this.progress?"Done":"Cancel"}</button>
          </span>
        </footer>
      </div>
    `}addLabel(){let t=this.picked;if(!t.length)return"Pick a product";let r=t.reduce((i,n)=>i+n.quantity,0);return t.length===1&&r===1?`Add ${t[0].candidate.name} to cart`:`Add ${r} to cart`}renderMatch(t){let r=[t.brand&&!t.name.toLowerCase().includes(t.brand.toLowerCase())?t.brand:"",t.size].filter(Boolean).join(" \xB7 "),i=[re(t.price),t.aisle].filter(Boolean).join(" \xB7 "),n=this.quantityOf(t),o=["match",t.recommended?"recommended":"",t.in_stock===!1?"unavailable":"",n?"chosen":""].join(" ");return a`<div class="match-row ${n?"chosen":""}">
      <button class=${o} @click=${()=>this.select(t)} ?disabled=${this.busy}>
      ${t.image_url&&!this.brokenImages.has(t.image_url)?a`<img
            src=${t.image_url}
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            @error=${()=>this.imageFailed(t.image_url)}
          />`:a`<span class="noimg" aria-hidden="true"></span>`}
      <span class="text">
        ${t.recommended?a`<span class="badge">Recommended</span>`:c}
        <span class="name">${t.name}</span>
        ${r?a`<span class="details">${r}</span>`:c}
        ${t.reason?a`<span class="reason">${t.reason}</span>`:c}
        <span class="meta">
          ${i}${t.in_stock===!1?a`<span class="oos">Out of stock</span>`:c}
        </span>
      </span>
    </button>
      <span class="stepper">
        <button class="step" @click=${()=>this.setQuantity(t,this.quantityOf(t)-1)} ?disabled=${this.busy||n<=0} aria-label=${`One less ${t.name}`}>−</button>
        <span class="qty-value">${n}</span>
        <button class="step" @click=${()=>this.setQuantity(t,this.quantityOf(t)+1)} ?disabled=${this.busy||n>=99} aria-label=${`One more ${t.name}`}>+</button>
      </span>
    </div>`}};D.properties={item:{attribute:!1},results:{state:!0},query:{state:!0},busy:{state:!0},error:{state:!0},searched:{state:!0},confirmRemove:{state:!0},brokenImages:{state:!0},picks:{state:!0}},D.styles=v`
    .qty {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-top: 6px;
      font-size: 14px;
    }
    .qty .step {
      width: 32px;
      height: 32px;
      border-radius: 16px;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      background: transparent;
      font-size: 18px;
      line-height: 1;
    }
    .qty-value {
      min-width: 20px;
      text-align: center;
      font-weight: 500;
    }
    .qty-line {
      flex-basis: 100%;
      color: var(--secondary-text-color, #727272);
      font-size: 13px;
    }
    :host {
      position: fixed;
      inset: 0;
      z-index: 9000;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: var(--ha-font-family-body, Roboto, sans-serif);
      color: var(--primary-text-color, #212121);
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.45);
    }
    .sheet {
      position: relative;
      width: min(520px, 100% - 32px);
      max-height: min(720px, 100% - 48px);
      display: flex;
      flex-direction: column;
      background: var(--card-background-color, #fff);
      border-radius: var(--ha-dialog-border-radius, 24px);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
      overflow: hidden;
    }
    @media (max-width: 600px) {
      :host {
        align-items: flex-end;
      }
      .sheet {
        width: 100%;
        max-height: 88%;
        border-radius: 20px 20px 0 0;
        padding-bottom: env(safe-area-inset-bottom);
      }
    }
    header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      padding: 18px 16px 8px 20px;
    }
    h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 500;
    }
    .for {
      color: var(--secondary-text-color, #727272);
      font-size: 14px;
      margin-top: 2px;
      overflow-wrap: anywhere;
    }
    button {
      font: inherit;
      color: inherit;
      cursor: pointer;
    }
    .close {
      border: none;
      background: transparent;
      font-size: 18px;
      width: 40px;
      height: 40px;
      border-radius: 20px;
      color: var(--secondary-text-color, #727272);
    }
    form.search {
      display: flex;
      gap: 8px;
      padding: 4px 16px 8px;
    }
    form.search input {
      flex: 1;
      min-width: 0;
      min-height: 42px;
      padding: 0 14px;
      font-size: 16px;
      color: inherit;
      background: var(--secondary-background-color, #f5f5f5);
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      border-radius: 21px;
      outline: none;
    }
    form.search button {
      border: none;
      border-radius: 21px;
      padding: 0 16px;
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
      font-weight: 500;
    }
    form.search button:disabled {
      opacity: 0.5;
    }
    .error {
      margin: 0 16px 8px;
      padding: 8px 12px;
      border-radius: 8px;
      border-left: 4px solid var(--error-color, #db4437);
      background: var(--secondary-background-color, #f5f5f5);
      font-size: 14px;
    }
    .list {
      overflow-y: auto;
      padding: 0 8px;
      flex: 1;
    }
    .list[aria-busy="true"] {
      opacity: 0.6;
    }
    .empty {
      padding: 20px 12px;
      color: var(--secondary-text-color, #727272);
    }
    .match-row {
      display: flex;
      align-items: center;
      border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    }
    .match-row.chosen {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .stepper {
      display: flex;
      align-items: center;
      gap: 4px;
      padding-right: 6px;
    }
    .stepper .step {
      width: 32px;
      height: 32px;
      border-radius: 16px;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      background: transparent;
      font-size: 18px;
      line-height: 1;
    }
    .total {
      margin-top: 6px;
      padding: 6px 10px;
      border-radius: 8px;
      font-size: 13.5px;
      background: var(--secondary-background-color, #f5f5f5);
    }
    .total.ok {
      color: var(--success-color, #43a047);
    }
    .total.short {
      color: var(--warning-color, #ffa600);
    }
    .usual {
      margin-top: 4px;
      font-size: 13px;
      color: var(--primary-color, #03a9f4);
    }
    button.match {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      text-align: left;
      padding: 10px 8px;
      border: none;
      background: transparent;
      border-radius: 0;
      flex: 1;
      min-width: 0;
    }
    button.match:last-child {
      border-bottom: none;
    }
    button.match:hover,
    button.match:focus-visible {
      background: var(--secondary-background-color, #f5f5f5);
      outline: none;
    }
    img,
    .noimg {
      flex: none;
      width: 52px;
      height: 52px;
      border-radius: 8px;
      object-fit: contain;
      background: #fff;
    }
    .noimg {
      background: var(--secondary-background-color, #f5f5f5);
    }
    .text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .name {
      font-size: 15px;
      line-height: 1.3;
    }
    .details,
    .meta {
      font-size: 13px;
      color: var(--secondary-text-color, #727272);
    }
    .oos {
      margin-left: 6px;
      color: var(--warning-color, #ffa600);
      font-weight: 500;
    }
    .badge {
      align-self: flex-start;
      font-size: 11.5px;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--text-primary-color, #fff);
      background: var(--success-color, #43a047);
      border-radius: 6px;
      padding: 1px 6px;
      margin-bottom: 2px;
    }
    .reason {
      font-size: 13px;
      color: var(--success-color, #43a047);
    }
    button.match.recommended {
      background: var(--secondary-background-color, #f5f5f5);
      border-radius: 10px;
    }
    button.match.unavailable .name,
    button.match.unavailable img {
      opacity: 0.55;
    }
    .confirm-row {
      padding: 8px 16px 0;
    }
    .confirm-row .use {
      width: 100%;
      min-height: 44px;
      border: none;
      border-radius: 22px;
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
      font-weight: 500;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      padding: 0 16px;
    }
    .pick {
      flex: none;
      color: var(--primary-color, #03a9f4);
      font-weight: 500;
      padding: 0 6px;
    }
    footer {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 16px 14px;
      border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    }
    footer button {
      border: none;
      background: transparent;
      min-height: 40px;
      padding: 0 12px;
      border-radius: 20px;
      font-weight: 500;
    }
    .remove {
      color: var(--error-color, #db4437);
    }
    .remove.confirm {
      background: var(--error-color, #db4437);
      color: #fff;
    }
    .cancel,
    .skip {
      color: var(--primary-color, #03a9f4);
    }
    .right {
      display: flex;
      gap: 4px;
    }
    .progress {
      margin-left: 10px;
      font-size: 14px;
      font-weight: 400;
      color: var(--secondary-text-color, #727272);
      white-space: nowrap;
    }
  `;customElements.get("kroger-restock-fix")||customElements.define("kroger-restock-fix",D);function H(s,e){if(s.result===void 0&&s.count!==void 0)return lt(s);switch(s.result){case"skipped":return{text:`Skipped: ${e}`,tone:"info"};case"added":return s.error?{text:`Added ${s.added??1} more, cart push pending: ${e}`,tone:"warning"}:s.pushed===!1?{text:`Added ${s.added??1} more, not in the cart yet: ${e}`,tone:"info"}:{text:`Added ${s.added??1} more: ${e}`,tone:"success"};case"linked":return{text:`Linked to pantry: ${e}`,tone:"success"};case"have_it":return{text:`Have it: ${e}`,tone:"success"};case"in_cart":return{text:`Ordering: ${e}${s.quantity&&s.quantity>1?` \xD7${s.quantity}`:""}`,tone:"success"};case"ordered":return{text:`Ordering: ${e}`,tone:"success"};case"in_pantry":return{text:`In pantry: ${e}`,tone:"success"};case"waiting":return{text:`Still needs a decision: ${e}`,tone:"warning"};default:return{text:s.error||`Done: ${e}`,tone:s.error?"error":"info"}}}function lt(s){let e=Number(s.count??0);if(!e)return{text:"Nothing waiting for a pantry link",tone:"info"};let t=Number(s.waiting??0);return{text:`Ordered ${Number(s.ordered??0)} of ${e}`+(t?` \xB7 ${t} still need a product choice (Fix)`:""),tone:t?"warning":"success"}}var B=class extends m{constructor(){super(...arguments);this.mode="check";this.bulkCount=0;this.confirmBulk=!1;this.qty=1;this.found=[];this.query="";this.busy=!1;this.error="";this.searched=!1;this.keyHandler=t=>{t.key==="Escape"&&this.close()}}connectedCallback(){super.connectedCallback(),this.query=this.item.tandoor?.search||this.item.tandoor?.food||this.item.name,this.qty=Math.max(1,this.item.quantity??1),document.addEventListener("keydown",this.keyHandler)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("keydown",this.keyHandler)}firstUpdated(){this.mode==="link"&&this.query.trim()&&this.search()}close(){this.remove(),this.onClose?.()}skipForNow(){this.remove(),this.onSkip?.()}finish(t){this.remove(),this.onDone?.(t)}async search(){let t=this.query.trim();if(!(!t||this.busy)){this.busy=!0,this.error="";try{let r=await this.callService("search_pantry",{query:t});this.found=(r.products??[]).slice(0,10),this.searched=!0}catch(r){this.error=r?.message||String(r)}finally{this.busy=!1}}}async orderAll(){if(!this.confirmBulk){this.confirmBulk=!0;return}this.confirmBulk=!1,await this.run("order_not_in_pantry",{})}async link(t){await this.run("link_pantry",{item_id:this.item.item_id,grocy_product_id:t.id})}async decide(t){if(this.mode==="cart"){await this.cart(t==="skip"?"skip":"add_more");return}await this.run("pantry_decision",{item_id:this.item.item_id,decision:t})}async cart(t){await this.run("already_in_cart_decision",{item_id:this.item.item_id,decision:t})}async run(t,r){if(!this.busy){this.busy=!0,this.error="";try{this.finish(await this.callService(t,r))}catch(i){this.error=i?.message||String(i)}finally{this.busy=!1}}}render(){let t=this.mode==="cart"?this.item.already_in_cart:void 0,r=t?{food:t.food,note:t.note,pantry:t.text,checked:null}:this.mode==="quantity"?{...this.item.tandoor??{},pantry:this.item.tandoor?.order,checked:null}:this.item.tandoor??{},i=this.mode==="link"?"Link to pantry item":this.mode==="cart"?"Already in cart":this.mode==="quantity"?"How many?":"Check pantry",n=this.progress&&this.progress.total>1?a`<span class="progress">${this.progress.index} of ${this.progress.total}</span>`:c;return a`
      <div class="backdrop" @click=${this.close}></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="title">
        <header>
          <div>
            <h2 id="title">${i}${n}</h2>
            <div class="for">for “${r.food||this.item.name}”${r.note?a` · ${r.note}`:c}</div>
          </div>
          <button class="close" @click=${this.close} aria-label="Close">✕</button>
        </header>
        ${r.pantry?a`<div class="pantry">
              ${r.pantry}${r.checked?a`<div class="checked">${r.checked}</div>`:c}
            </div>`:c}
        ${this.error?a`<div class="error" role="alert">${this.error}</div>`:c}
        ${this.mode==="link"?this.renderLink():this.mode==="cart"?this.renderCart():this.mode==="quantity"?this.renderQuantity():this.renderCheck()}
        <footer>
          <button class="skip-item" @click=${()=>this.decide("skip")} ?disabled=${this.busy}>
            ${this.mode==="cart"?"Skip":"Skip item"}
          </button>
          <span class="right">
            ${this.progress&&this.progress.index<this.progress.total?a`<button class="later" @click=${this.skipForNow} ?disabled=${this.busy}>Next</button>`:c}
            <button class="cancel" @click=${this.close}>${this.progress?"Done":"Cancel"}</button>
          </span>
        </footer>
      </div>
    `}renderCheck(){return a`<div class="choices">
      <button class="primary" @click=${()=>this.decide("order")} ?disabled=${this.busy}>Order</button>
      <button class="secondary" @click=${()=>this.decide("have_it")} ?disabled=${this.busy}>Have it</button>
    </div>`}renderQuantity(){return a`<div class="choices qty">
      <button class="step" @click=${()=>this.qty=Math.max(1,this.qty-1)} ?disabled=${this.qty<=1||this.busy} aria-label="One less">−</button>
      <span class="qty-value">${this.qty}</span>
      <button class="step" @click=${()=>this.qty=Math.min(99,this.qty+1)} ?disabled=${this.qty>=99||this.busy} aria-label="One more">+</button>
      <button class="primary" @click=${this.confirm} ?disabled=${this.busy}>Order ${this.qty}</button>
    </div>`}async confirm(){await this.run("confirm_quantity",{item_id:this.item.item_id,quantity:this.qty})}renderCart(){let t=this.item.already_in_cart?.quantity??1;return a`<div class="choices">
      <button class="primary" @click=${()=>this.cart("add_more")} ?disabled=${this.busy}>
        Add ${t} more
      </button>
    </div>`}renderLink(){return a`
      <form
        class="search"
        @submit=${t=>{t.preventDefault(),this.search()}}
      >
        <input
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          .value=${this.query}
          @input=${t=>this.query=t.target.value}
          placeholder="Search your pantry (Grocy)"
          aria-label="Search pantry"
        />
        <button type="submit" ?disabled=${!this.query.trim()||this.busy}>Search</button>
      </form>
      <div class="list" aria-busy=${this.busy?"true":"false"}>
        ${this.found.length?this.found.map(t=>a`<button class="match" @click=${()=>this.link(t)} ?disabled=${this.busy}>
                <span class="text"
                  ><span class="name">${t.name}</span>${t.stock_unit?a`<span class="details">Counted in ${t.stock_unit}</span>`:c}</span
                >
                <span class="pick">Link</span>
              </button>`):a`<div class="empty">
              ${this.searched?"No pantry products found. Try other words.":"Searching your pantry\u2026"}
            </div>`}
      </div>
      <div class="choices">
        <button class="secondary" @click=${()=>this.decide("order")} ?disabled=${this.busy}>Order anyway</button>
      </div>
      ${this.bulkCount>1&&this.item.status==="link_pantry"?a`<div class="choices">
            <button class="bulk ${this.confirmBulk?"primary":"secondary"}" @click=${this.orderAll} ?disabled=${this.busy}>
              ${this.confirmBulk?`Order all ${this.bulkCount} items? Tap again`:`Order all ${this.bulkCount} not-in-pantry items`}
            </button>
          </div>`:c}
    `}};B.properties={item:{attribute:!1},mode:{attribute:!1},found:{state:!0},query:{state:!0},busy:{state:!0},error:{state:!0},searched:{state:!0},confirmBulk:{state:!0},qty:{state:!0}},B.styles=v`
    :host {
      position: fixed;
      inset: 0;
      z-index: 9000;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: var(--ha-font-family-body, Roboto, sans-serif);
      color: var(--primary-text-color, #212121);
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.45);
    }
    .sheet {
      position: relative;
      width: min(520px, 100% - 32px);
      max-height: min(720px, 100% - 48px);
      display: flex;
      flex-direction: column;
      background: var(--card-background-color, #fff);
      border-radius: var(--ha-dialog-border-radius, 24px);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
      overflow: hidden;
    }
    @media (max-width: 600px) {
      :host {
        align-items: flex-end;
      }
      .sheet {
        width: 100%;
        max-height: 88%;
        border-radius: 20px 20px 0 0;
        padding-bottom: env(safe-area-inset-bottom);
      }
    }
    header {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      padding: 18px 16px 8px 20px;
    }
    h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 500;
    }
    .progress {
      margin-left: 10px;
      font-size: 14px;
      font-weight: 400;
      color: var(--secondary-text-color, #727272);
    }
    .for,
    .checked,
    .details {
      color: var(--secondary-text-color, #727272);
      font-size: 13.5px;
      overflow-wrap: anywhere;
    }
    button {
      font: inherit;
      color: inherit;
      cursor: pointer;
    }
    .close {
      border: none;
      background: transparent;
      font-size: 18px;
      width: 40px;
      height: 40px;
      border-radius: 20px;
      color: var(--secondary-text-color, #727272);
    }
    .pantry {
      margin: 4px 16px 8px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--secondary-background-color, #f5f5f5);
      font-size: 15px;
      line-height: 1.35;
    }
    .error {
      margin: 0 16px 8px;
      padding: 8px 12px;
      border-radius: 8px;
      border-left: 4px solid var(--error-color, #db4437);
      background: var(--secondary-background-color, #f5f5f5);
    }
    .choices.qty {
      align-items: center;
    }
    .choices.qty .step {
      flex: 0 0 44px;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      background: transparent;
      font-size: 20px;
    }
    .qty-value {
      min-width: 28px;
      text-align: center;
      font-size: 18px;
      font-weight: 500;
    }
    .choices {
      display: flex;
      gap: 8px;
      padding: 8px 16px 12px;
    }
    .choices button {
      flex: 1;
      min-height: 44px;
      border-radius: 22px;
      font-weight: 500;
    }
    .primary {
      border: none;
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
    }
    .secondary {
      border: 1px solid var(--primary-color, #03a9f4);
      background: transparent;
      color: var(--primary-color, #03a9f4);
    }
    form.search {
      display: flex;
      gap: 8px;
      padding: 4px 16px 8px;
    }
    form.search input {
      flex: 1;
      min-width: 0;
      min-height: 42px;
      padding: 0 14px;
      font-size: 16px;
      color: inherit;
      background: var(--secondary-background-color, #f5f5f5);
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      border-radius: 21px;
      outline: none;
    }
    form.search button {
      border: none;
      border-radius: 21px;
      padding: 0 16px;
      background: var(--primary-color, #03a9f4);
      color: var(--text-primary-color, #fff);
      font-weight: 500;
    }
    .list {
      overflow-y: auto;
      padding: 0 8px;
      flex: 1;
    }
    .empty {
      padding: 16px 12px;
      color: var(--secondary-text-color, #727272);
    }
    button.match {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      text-align: left;
      padding: 12px 8px;
      border: none;
      border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      background: transparent;
    }
    .text {
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .name {
      font-size: 15px;
    }
    .pick {
      color: var(--primary-color, #03a9f4);
      font-weight: 500;
    }
    footer {
      display: flex;
      justify-content: space-between;
      padding: 10px 16px 14px;
      border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    }
    footer button {
      border: none;
      background: transparent;
      min-height: 40px;
      padding: 0 12px;
      border-radius: 20px;
      font-weight: 500;
    }
    .skip-item {
      color: var(--error-color, #db4437);
    }
    .cancel,
    .later {
      color: var(--primary-color, #03a9f4);
    }
    .right {
      display: flex;
      gap: 4px;
    }
  `;customElements.get("kroger-restock-pantry")||customElements.define("kroger-restock-pantry",B);function ut(s){return s?.auth?.external}function Mt(s,e=window){let t=ut(s);return!!(t?.config?.hasBarCodeScanner&&typeof t.fireMessage=="function"&&typeof e.externalBus=="function")}var W=class{constructor(e,t=window){this.bus=e;this.win=t}get open(){return this.wrapper!==void 0}start(e){this.open&&this.restore(),this.options=e,this.original=this.win.externalBus;let t=this.original;this.wrapper=r=>{try{this.inspect(typeof r=="string"?JSON.parse(r):r)}catch{}return t(r)},this.win.externalBus=this.wrapper,this.bus.fireMessage({type:"bar_code/scan",payload:{title:e.title,description:e.description,...e.alternativeLabel?{alternative_option_label:e.alternativeLabel}:{}}})}notify(e){this.open&&this.bus.fireMessage({type:"bar_code/notify",payload:{message:e}})}close(){this.open&&(this.bus.fireMessage({type:"bar_code/close"}),this.restore())}inspect(e){if(!(!e||e.type!=="command")){if(e.command==="bar_code/scan_result"){let t=e.payload??{};typeof t.rawValue=="string"&&this.options?.onCode(t.rawValue,String(t.format??"unknown"))}else if(e.command==="bar_code/aborted"){let t=String(e.payload?.reason??"canceled"),r=this.options;this.restore(),r?.onClose(t)}}}restore(){this.wrapper&&this.win.externalBus===this.wrapper&&this.original&&(this.win.externalBus=this.original),this.wrapper=void 0,this.original=void 0,this.options=void 0}};function E(s){let e=s.name??"";switch(s.result){case"in_cart":{let t=[e,s.size].filter(Boolean).join(" ");return s.aisle&&(t+=` \xB7 ${s.aisle}`),s.already_in_cart?{text:`\u2713 In cart (recorded): ${t}`,tone:"success"}:s.pushed===!1?{text:`\u2713 On list, cart push pending: ${t}`,tone:"warning"}:{text:`\u2713 In cart: ${t}`,tone:"success"}}case"waiting":return{text:`\u23F3 Waiting on stock: ${e}`,tone:"info"};case"unmatched":return{text:`? Unknown code ${s.upc||e} (added for you to fix)`,tone:"warning"};case"needs_review":return{text:`\u2022 Needs review: ${e}`,tone:"warning"};case"duplicate":return s.debounced?{text:"Already scanned",tone:"info"}:{text:`\u21BA Already on list (qty ${s.quantity}): ${e}`,tone:"info"};case"chosen":{let t=s.lines??[],r=t.filter(o=>o.result==="already_in_cart").length,i=t.length-r,n=`\u2713 In cart: ${e} \u2014 ${i} product${i===1?"":"s"}`;return r&&(n+=` \xB7 ${r} already in cart (asks on its row)`),{text:n,tone:"success"}}case"confirm_quantity":return{text:`How many? ${e}: ${s.message||"suggest 1"}`,tone:"warning"};case"already_in_cart":return{text:`\u21BA ${s.message||"Already in cart"}: ${e} (Add more or Skip)`,tone:"warning"};case"ignored":return{text:`\u2298 ${s.message||"Ignored"}`,tone:"warning"};default:return{text:s.error||"Done",tone:s.error?"error":"info"}}}function Q(s){return s.warning?{text:`\u26A0 ${s.warning}`,tone:"warning"}:s.result==="removed"?{text:`Removed: ${s.name}`,tone:"info"}:s.error?{text:`Quantity ${s.quantity} saved; cart push pending: ${s.name}`,tone:"warning"}:{text:`${s.name}: \xD7${s.quantity}`,tone:"success"}}function Ot(s){let e=s.trim();if(!e)return null;if(/https?:\/\//i.test(e))return{kind:"url",value:e};let t=e.replace(/[\s-]/g,"");return/^\d{4,14}$/.test(t)?{kind:"upc",value:t}:{kind:"name",value:e}}function Tt(s,e=Date.now()){if(!s)return"";let t=Date.parse(s);if(Number.isNaN(t))return"";let r=Math.max(0,Math.round((e-t)/1e3));if(r<45)return"just now";let i=Math.round(r/60);if(i<60)return`${i} min ago`;let n=Math.round(i/60);return n<24?`${n} h ago`:`${Math.round(n/24)} d ago`}var y="kroger-restock-card",ie="kroger_restock",It=4e3,se=3e3,ht={link_pantry:"link",check_pantry:"check",confirm_quantity:"quantity"};function ne(){try{let s=new URL(import.meta.url);return{base:s.href.slice(0,s.href.lastIndexOf("/")+1).split("?")[0],version:s.searchParams.get("v")??""}}catch{return{base:"/kroger_restock_frontend/",version:""}}}function Lt(s){window.dispatchEvent(new CustomEvent("haptic",{detail:s}))}var q=class extends m{constructor(){super(...arguments);this._busy=!1;this._text="";this._confirmBulk=!1;this._scanning=!1;this.queue=Promise.resolve();this.lastCode="";this.lastCodeAt=0}static getConfigElement(){return document.createElement(`${y}-editor`)}static getStubConfig(t){return{entity:Nt(t)??"",rows:10}}setConfig(t){if(!t)throw new Error("Invalid configuration");this._config={rows:10,scanner:"auto",show_input:!0,show_actions:!0,...t}}getCardSize(){return 2+Math.min(this.items.length,this._config?.rows??10)}getGridOptions(){return{columns:12,min_columns:6,rows:"auto"}}connectedCallback(){super.connectedCallback(),this.clock=window.setInterval(()=>this.requestUpdate(),3e4)}disconnectedCallback(){super.disconnectedCallback(),window.clearInterval(this.clock),window.clearTimeout(this.confirmTimer),this.native?.close(),this.closeCamera()}shouldUpdate(t){if(!t.has("hass")||t.size>1)return!0;let r=t.get("hass"),i=this.entityId;return!r||!i||r.states[i]!==this.hass.states[i]}get entityId(){return this._config?.entity||Nt(this.hass)}get stateObj(){let t=this.entityId;return t?this.hass?.states?.[t]:void 0}get items(){let t=this.stateObj?.attributes?.items;return Array.isArray(t)?t:[]}get notInPantryCount(){return Number(this.stateObj?.attributes?.not_in_pantry_count??0)}get needsFix(){let t=this.stateObj?.attributes?.needs_fix;return Array.isArray(t)?t:[]}get entryId(){return this.stateObj?.attributes?.config_entry_id}get scannerKind(){let t=this._config?.scanner??"auto";if(t==="off")return null;let r=Mt(this.hass);return t==="app"?r?"app":null:t==="camera"?"camera":r?"app":"camera"}async callService(t,r){let i={...r};return this.entryId&&(i.config_entry_id=this.entryId),(await this.hass.connection.sendMessagePromise({type:"call_service",domain:ie,service:t,service_data:i,return_response:!0}))?.response??{}}show(t){this._line=t,Lt(t.tone==="success"?"success":t.tone==="error"?"failure":"warning")}showError(t){let r={text:t?.message||String(t),tone:"error"};return this.show(r),r}enqueue(t){let r=this.queue.then(t,t);return this.queue=r.catch(()=>{}),r}async scanCode(t){let r=Date.now();if(!(t===this.lastCode&&r-this.lastCodeAt<se))return this.lastCode=t,this.lastCodeAt=r,this.enqueue(async()=>{this._busy=!0;try{let i=E(await this.callService("scan_upc",{upc:t,source:"card"}));return this.show(i),i}catch(i){return this.showError(i)}finally{this._busy=!1}})}async submitText(){let t=this._text,r=Ot(t);r&&(this._text="",await this.enqueue(async()=>{this._busy=!0;try{let i;r.kind==="url"?i=await this.callService("scan_upc",{url:r.value,source:"card"}):r.kind==="upc"?i=await this.callService("scan_upc",{upc:r.value,source:"card"}):i=await this.callService("add_item",{name:r.value,source:"card"}),this.show(E(i))}catch(i){this.showError(i),this._text||(this._text=t)}finally{this._busy=!1}}))}startScan(){let t=this.scannerKind;t==="app"?this.startNative():t==="camera"&&this.openCamera()}startNative(){let t=ut(this.hass);t&&(this.native??=new W(t),this._scanning=!0,this.native.start({title:"Scan groceries",description:"Aim at the barcode. Keep scanning; close when you're done.",alternativeLabel:"Type it instead",onCode:r=>{this.scanCode(r).then(i=>{i&&this.native?.notify(i.text)})},onClose:r=>{this._scanning=!1,r==="alternative_options"&&this.updateComplete.then(()=>this.renderRoot.querySelector("input")?.focus())}}))}openCamera(){if(this.camera)return;let{base:t,version:r}=ne(),i=document.createElement("kroger-restock-camera");i.wasmUrl=`${t}zxing_reader.wasm${r?`?v=${r}`:""}`,i.onCode=n=>{this.scanCode(n).then(o=>{o&&this.camera&&(this.camera.message=o)})},i.onClose=()=>this.closeCamera(),document.body.appendChild(i),this.camera=i,this._scanning=!0}closeCamera(){this.camera?.remove(),this.camera=void 0,this._scanning=!1}async setQuantity(t,r){if(r<1&&this._confirmRemove!==t.item_id){this._confirmRemove=t.item_id,window.clearTimeout(this.confirmTimer),this.confirmTimer=window.setTimeout(()=>this._confirmRemove=void 0,It),Lt("light");return}this._confirmRemove=void 0,await this.enqueue(async()=>{this._busy=!0;try{this.show(Q(await this.callService("set_quantity",{item_id:t.item_id,quantity:r})))}catch(i){this.showError(i)}finally{this._busy=!1}})}undo(t){return this.setQuantity(t,t.quantity-(t.added??1))}openFix(t,r){document.querySelector("kroger-restock-fix")?.remove();let i=document.createElement("kroger-restock-fix");return i.item=t,i.progress=r,i.callService=(n,o)=>this.callService(n,o),i.onDone=(n,o)=>this.show(o==="remove"?Q(n):E(n)),document.body.appendChild(i),i}openPantry(t,r,i){document.querySelector("kroger-restock-pantry")?.remove();let n=document.createElement("kroger-restock-pantry");return n.item=t,n.mode=i??(t.already_in_cart?"cart":ht[t.status]??"check"),n.progress=r,n.bulkCount=this.notInPantryCount,n.callService=(o,l)=>this.callService(o,l),n.onDone=o=>this.show(H(o,t.name)),document.body.appendChild(n),n}openDecision(t,r){return t.already_in_cart||t.status in ht?this.openPantry(t,r):this.openFix(t,r)}async pantryDecision(t,r){await this.enqueue(async()=>{this._busy=!0;try{this.show(H(await this.callService("pantry_decision",{item_id:t.item_id,decision:r}),t.name))}catch(i){this.showError(i)}finally{this._busy=!1}})}async confirmQuantity(t){await this.enqueue(async()=>{this._busy=!0;try{let r=await this.callService("confirm_quantity",{item_id:t.item_id,quantity:t.quantity});this.show(E(r))}catch(r){this.showError(r)}finally{this._busy=!1}})}async orderAllNotInPantry(){if(!this._confirmBulk){this._confirmBulk=!0,window.clearTimeout(this.confirmTimer),this.confirmTimer=window.setTimeout(()=>this._confirmBulk=!1,It);return}this._confirmBulk=!1,await this.enqueue(async()=>{this._busy=!0;try{this.show(lt(await this.callService("order_not_in_pantry",{})))}catch(t){this.showError(t)}finally{this._busy=!1}})}async alreadyInCart(t,r){await this.enqueue(async()=>{this._busy=!0;try{let i=await this.callService("already_in_cart_decision",{item_id:t.item_id,decision:r});this.show(H(i,t.name))}catch(i){this.showError(i)}finally{this._busy=!1}})}fixAll(){let t=this.needsFix.map(o=>o.item_id),r=t.length,i=0,n=()=>{let o=new Map(this.needsFix.map(h=>[h.item_id,h]));for(;t.length&&!o.has(t[0]);)t.shift(),i+=1;let l=t.shift();if(l===void 0)return;i+=1;let d=o.get(l);if(d.already_in_cart||d.status in ht){let h=this.openPantry(d,{index:i,total:r});h.onDone=u=>{this.show(H(u,d.name)),n()},h.onSkip=n;return}let p=this.openFix(d,{index:i,total:r});p.onDone=(h,u)=>{this.show(u==="remove"?Q(h):E(h)),n()},p.onSkip=n};n()}render(){if(!this._config||!this.hass)return c;let t=this._config,r=this.stateObj,i=this.scannerKind,n=this.items.slice(0,t.rows??10);return a`
      <ha-card .header=${t.title||void 0}>
        <div class="controls">
          ${i?a`<button
                class="scan"
                @click=${this.startScan}
                ?disabled=${this._scanning}
                aria-label="Scan a barcode"
              >
                <ha-icon icon="mdi:barcode-scan"></ha-icon><span>Scan</span>
              </button>`:c}
          ${this.renderFixButton()} ${this.renderBulkButton()}
          ${t.shortcut?a`<a
                class="scan secondary"
                href=${`shortcuts://run-shortcut?name=${encodeURIComponent(t.shortcut)}`}
                aria-label="Run the iPhone Shortcut"
                ><ha-icon icon="mdi:apple-ios"></ha-icon><span>Shortcut</span></a
              >`:c}
          ${t.show_input?a`<form
                class="add"
                @submit=${o=>{o.preventDefault(),this.submitText()}}
              >
                <input
                  type="text"
                  enterkeyhint="send"
                  autocomplete="off"
                  .value=${this._text}
                  @input=${o=>this._text=o.target.value}
                  placeholder="Barcode, name or link"
                  aria-label="Barcode, item name or Kroger link"
                />
                <button type="submit" ?disabled=${!this._text.trim()||this._busy} aria-label="Add">
                  <ha-icon icon="mdi:plus"></ha-icon>
                </button>
              </form>`:c}
        </div>
        ${this._line?a`<div class="line ${this._line.tone}" role="status">${this._line.text}</div>`:c}
        ${r?n.length===0?a`<div class="empty">Nothing scanned yet.</div>`:a`<ul class="rows">
                ${n.map(o=>this.renderRow(o))}
              </ul>`:a`<div class="empty warn">
              Pick the Kroger Restock "Recently scanned" sensor in the card settings.
            </div>`}
        ${this.renderConnections()}
      </ha-card>
    `}renderConnections(){let t=this.stateObj?.attributes?.connections;if(!t||!t.tandoor?.configured&&!t.grocy?.configured)return c;let r=n=>{if(!n)return"never";let o=new Date(n);return Number.isNaN(o.getTime())?"never":o.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})},i=[];if(t.tandoor?.configured){let n=t.tandoor.last_counts,o=n?` \xB7 ${n.imported} new, ${n.in_pantry} in pantry, ${n.ordered} ordered, ${n.waiting} waiting`:"";i.push(a`<div class=${t.tandoor.error?"conn error":"conn"}>
          Tandoor: ${t.tandoor.error?`can't connect (${t.tandoor.error})`:`imported ${r(t.tandoor.last_import)}${o}`}
        </div>`)}return t.grocy?.configured&&i.push(a`<div class=${t.grocy.error?"conn error":"conn"}>
          Pantry: ${t.grocy.error?`Grocy didn't answer (${t.grocy.error})`:`checked ${r(t.grocy.last_check)}`}
        </div>`),a`<div class="connections">${i}</div>`}renderBulkButton(){let t=this.notInPantryCount;return t?a`<button
      class="bulk ${this._confirmBulk?"confirm":""}"
      @click=${this.orderAllNotInPantry}
      ?disabled=${this._busy}
      title="Order every item still waiting for a pantry link"
    >
      <ha-icon icon="mdi:cart-arrow-down"></ha-icon>
      <span>${this._confirmBulk?`Order ${t} item${t===1?"":"s"}?`:`Order all not in pantry (${t})`}</span>
    </button>`:c}renderFixButton(){let t=this.needsFix.length;return a`<button
      class="fixall"
      @click=${this.fixAll}
      ?disabled=${t===0}
      aria-label=${t?`Fix ${t} item${t===1?"":"s"} that need a product picked`:"Nothing to fix"}
      title=${t?"Pick the right product for items that need review":"Nothing needs fixing"}
    >
      <ha-icon icon="mdi:auto-fix"></ha-icon><span>Fix</span>${t?a`<span class="badge">${t>99?"99+":t}</span>`:c}
    </button>`}renderRow(t){let r=this._config.show_actions,i=t.status==="needs_review"||t.status==="unmatched",n=t.tandoor,o=t.already_in_cart,l=["link_pantry","check_pantry","in_pantry"].includes(t.status),d=!!n&&(n.pantry_state==="not_in_pantry"||n.pantry_link==="auto"),p=t.status==="link_pantry"?"Link":t.status==="check_pantry"?"Check":"",h=this._confirmRemove===t.item_id,u=!!t.lines?.length,f=u?n?.search||n?.food||t.name:[t.name,t.size?`(${t.size})`:""].filter(Boolean).join(" "),g=t.status==="in_cart"&&/out of stock/i.test(t.status_text??"");return a`<li class="row status-${t.status} ${g?"out-now":""}">
      <div class="main">
        <div class="name">
          <span>${f}</span>${t.quantity>1&&!u?a`<span class="qty">×${t.quantity}</span>`:c}
        </div>
        ${u?a`<ul class="lines">
              ${t.lines.map(b=>a`<li>
                  <span class="line-name">${b.name}</span>${b.size?a` <span class="line-size">${b.size}</span>`:c}
                  <span class="line-qty">×${b.quantity}</span>
                </li>`)}
            </ul>`:c}
        <div class="sub">
          ${t.status_text??t.status}${t.at?a` · ${Tt(t.at)}`:c}
        </div>
        ${n?a`<div class="tandoor">
              <span class="chip">Tandoor</span>${n.note?a`<span class="note">${n.note}</span>`:c}${n.checked?a`<span class="checked">${n.checked}</span>`:c}
            </div>`:c}
        ${n&&n.pantry&&!l?a`<div class="pantry-line">
              <span class="pantry-text">${n.pantry}</span>${d?a`<button class="link" @click=${()=>this.openPantry(t,void 0,"link")}>Link</button>`:c}
            </div>`:c}
        ${n?.order?a`<div class="order-line ${n.order_comparable===!1?"guess":""}">${n.order}</div>`:c}
        ${r&&t.status==="confirm_quantity"?a`<div class="inline-actions">
              <button class="text" @click=${()=>this.confirmQuantity(t)} ?disabled=${this._busy}>
                Order ${t.quantity}
              </button>
            </div>`:c}
        ${n?.kroger&&l?a`<div class="recommended">
              <span class="label">Recommended:</span> ${n.kroger.name}${n.kroger.reason?a` <span class="reason">· ${n.kroger.reason}</span>`:c}
            </div>`:c}
        ${o?a`<div class="incart">
              <span class="chip">Tandoor</span><span class="incart-text">${o.text}</span>${o.note?a`<span class="note">${o.note}</span>`:c}
            </div>`:c}
        ${r&&o?a`<div class="inline-actions">
              <button class="text" @click=${()=>this.alreadyInCart(t,"add_more")} ?disabled=${this._busy}>
                Add more
              </button>
              <button class="text" @click=${()=>this.alreadyInCart(t,"skip")} ?disabled=${this._busy}>
                Skip
              </button>
            </div>`:c}
        ${r&&t.status==="in_pantry"?a`<div class="inline-actions">
              <button class="text" @click=${()=>this.pantryDecision(t,"have_it")} ?disabled=${this._busy}>
                Have it
              </button>
              <button class="text" @click=${()=>this.pantryDecision(t,"order")} ?disabled=${this._busy}>
                Order anyway
              </button>
            </div>`:c}
      </div>
      ${r?a`<div class="actions">
            ${t.can_undo?a`<button class="text" @click=${()=>this.undo(t)} ?disabled=${this._busy}>
                  Undo +${t.added??1}
                </button>`:c}
            ${i?a`<button class="text" @click=${()=>this.openFix(t)}>
                  ${t.status==="needs_review"&&n?"Choose":"Fix"}
                </button>`:c}
            ${p?a`<button class="text" @click=${()=>this.openPantry(t)}>${p}</button>`:c}

            <button
              class="icon ${h?"confirm":""}"
              @click=${()=>this.setQuantity(t,t.quantity-1)}
              ?disabled=${this._busy}
              aria-label=${t.quantity>1?`One less ${t.name}`:`Remove ${t.name}`}
            >
              ${h?a`<span>Remove?</span>`:a`<ha-icon icon=${t.quantity>1?"mdi:minus":"mdi:delete-outline"}></ha-icon>`}
            </button>
            <button
              class="icon"
              @click=${()=>this.setQuantity(t,t.quantity+1)}
              ?disabled=${this._busy||t.quantity>=99}
              aria-label=${`One more ${t.name}`}
            >
              <ha-icon icon="mdi:plus"></ha-icon>
            </button>
          </div>`:c}
    </li>`}};q.properties={hass:{attribute:!1},_config:{state:!0},_line:{state:!0},_busy:{state:!0},_text:{state:!0},_confirmRemove:{state:!0},_confirmBulk:{state:!0},_scanning:{state:!0}},q.styles=v`
    ha-card {
      overflow: hidden;
    }
    .controls {
      display: flex;
      gap: 8px;
      padding: 12px 12px 4px;
      flex-wrap: wrap;
    }
    button,
    input,
    a.scan {
      font: inherit;
      color: inherit;
    }
    .scan {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 44px;
      padding: 0 16px;
      border: none;
      border-radius: 22px;
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      font-weight: 500;
      cursor: pointer;
      text-decoration: none;
    }
    .scan.secondary {
      background: transparent;
      color: var(--primary-color);
      border: 1px solid var(--primary-color);
    }
    .scan:disabled {
      opacity: 0.6;
    }
    .fixall {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 44px;
      padding: 0 14px;
      border-radius: 22px;
      border: 1px solid var(--warning-color, #ffa600);
      background: transparent;
      color: var(--warning-color, #ffa600);
      font-weight: 500;
      cursor: pointer;
    }
    .fixall .badge {
      min-width: 22px;
      height: 22px;
      padding: 0 6px;
      box-sizing: border-box;
      border-radius: 11px;
      background: var(--warning-color, #ffa600);
      color: #fff;
      font-size: 13px;
      line-height: 22px;
      text-align: center;
    }
    .fixall:disabled {
      border-color: var(--divider-color);
      color: var(--disabled-text-color, #bdbdbd);
      cursor: default;
    }
    form.add {
      flex: 1 1 200px;
      display: flex;
      min-width: 0;
      border: 1px solid var(--divider-color);
      border-radius: 22px;
      overflow: hidden;
      background: var(--card-background-color);
    }
    form.add input {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      padding: 0 14px;
      min-height: 42px;
      font-size: 16px; /* no zoom on iOS */
      outline: none;
    }
    form.add button {
      border: none;
      background: transparent;
      color: var(--primary-color);
      width: 44px;
      cursor: pointer;
    }
    form.add button:disabled {
      color: var(--disabled-text-color);
    }
    .line {
      margin: 8px 12px 0;
      padding: 8px 12px;
      border-radius: 8px;
      border-left: 4px solid var(--info-color, #039be5);
      background: var(--secondary-background-color);
      font-size: 14px;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }
    .line.success {
      border-left-color: var(--success-color, #43a047);
    }
    .line.warning {
      border-left-color: var(--warning-color, #ffa600);
    }
    .line.error {
      border-left-color: var(--error-color, #db4437);
    }
    .empty {
      padding: 16px 12px 20px;
      color: var(--secondary-text-color);
    }
    .empty.warn {
      color: var(--warning-color, #ffa600);
    }
    ul.rows {
      list-style: none;
      margin: 8px 0 4px;
      padding: 0;
    }
    li.row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-top: 1px solid var(--divider-color);
    }
    li.row:first-child {
      border-top: none;
    }
    .main {
      flex: 1;
      min-width: 0;
    }
    .name {
      display: flex;
      gap: 6px;
      align-items: baseline;
      font-size: 15px;
      line-height: 1.3;
    }
    .name span:first-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .qty {
      flex: none;
      font-weight: 600;
      color: var(--primary-color);
    }
    .sub {
      font-size: 12.5px;
      color: var(--secondary-text-color);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    ul.lines {
      list-style: none;
      margin: 2px 0 0;
      padding: 0 0 0 10px;
      border-left: 2px solid var(--divider-color);
      font-size: 13px;
    }
    ul.lines .line-size {
      color: var(--secondary-text-color);
    }
    ul.lines .line-qty {
      margin-left: 6px;
      font-weight: 500;
    }
    .order-line {
      margin-top: 2px;
      font-size: 13px;
      color: var(--primary-text-color);
    }
    .order-line.guess {
      color: var(--warning-color, #ffa600);
    }
    .pantry-line,
    .recommended {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 6px;
      margin-top: 2px;
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .recommended .label {
      color: var(--primary-color);
      font-weight: 500;
    }
    .pantry-line button.link {
      border: none;
      background: transparent;
      color: var(--primary-color);
      font: inherit;
      font-weight: 500;
      padding: 0 4px;
      cursor: pointer;
    }
    .bulk {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 40px;
      padding: 0 14px;
      border-radius: 20px;
      border: 1px solid var(--primary-color);
      background: transparent;
      color: var(--primary-color);
      font: inherit;
      font-weight: 500;
      cursor: pointer;
    }
    .bulk.confirm {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    .incart {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 6px;
      margin-top: 2px;
      font-size: 13px;
      color: var(--warning-color, #ffa600);
    }
    .incart .chip {
      font-size: 11px;
      padding: 0 6px;
      border-radius: 8px;
      background: var(--secondary-background-color, #f5f5f5);
      color: var(--secondary-text-color);
    }
    .incart .note {
      color: var(--secondary-text-color);
    }
    .tandoor {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      margin-top: 2px;
      font-size: 12.5px;
      color: var(--secondary-text-color);
    }
    .tandoor .chip {
      font-size: 11px;
      font-weight: 600;
      padding: 0 6px;
      border-radius: 6px;
      border: 1px solid var(--divider-color);
      color: var(--primary-text-color);
    }
    .tandoor .note {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 100%;
    }
    .inline-actions {
      display: flex;
      gap: 4px;
      margin: 2px 0 0 -8px;
    }
    .inline-actions button {
      border: none;
      background: transparent;
      color: var(--primary-color);
      font-weight: 500;
      min-height: 36px;
      padding: 0 8px;
      border-radius: 18px;
      cursor: pointer;
    }
    .connections {
      padding: 6px 12px 10px;
      border-top: 1px solid var(--divider-color);
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .connections .error {
      color: var(--error-color, #db4437);
    }
    .status-in_pantry .sub {
      color: var(--success-color, #43a047);
    }
    .status-check_pantry .sub,
    .status-link_pantry .sub,
    .out-now .sub,
    .status-needs_review .sub,
    .status-unmatched .sub,
    .status-check_cart .sub {
      color: var(--warning-color, #ffa600);
    }
    .actions {
      flex: none;
      display: flex;
      align-items: center;
      gap: 2px;
    }
    .actions button {
      border: none;
      background: transparent;
      cursor: pointer;
      min-height: 40px;
      border-radius: 20px;
      color: var(--secondary-text-color);
    }
    .actions button.icon {
      min-width: 40px;
    }
    .actions button.text {
      color: var(--primary-color);
      font-weight: 500;
      padding: 0 8px;
    }
    .actions button.confirm {
      color: var(--error-color, #db4437);
      font-weight: 600;
      padding: 0 8px;
    }
    .actions button:disabled {
      opacity: 0.5;
    }
  `;function Nt(s){if(s?.states)return Object.keys(s.states).find(e=>{let t=s.states[e]?.attributes;return e.startsWith("sensor.")&&Array.isArray(t?.items)&&"todo_entity_id"in(t??{})})}var oe=[{name:"entity",selector:{entity:{domain:"sensor",integration:"kroger_restock"}}},{name:"title",selector:{text:{}}},{name:"rows",selector:{number:{min:1,max:25,mode:"box"}}},{name:"scanner",selector:{select:{mode:"dropdown",options:[{value:"auto",label:"Automatic (app scanner, else camera)"},{value:"app",label:"Home Assistant app scanner only"},{value:"camera",label:"Browser camera only"},{value:"off",label:"No scan button"}]}}},{name:"show_input",selector:{boolean:{}}},{name:"show_actions",selector:{boolean:{}}},{name:"shortcut",selector:{text:{}}}],ae={entity:"Recently scanned sensor",title:"Title (optional)",rows:"Items to show",scanner:"Scan button",show_input:"Show the text field (barcode, name or link)",show_actions:"Show \u2212 / + / undo buttons",shortcut:"iPhone Shortcut to run (optional, name)"},ce={shortcut:"Adds a button that runs this Shortcut, e.g. Grocery scan. Leave empty for none."},U=class extends m{setConfig(e){this._config=e}render(){if(!this.hass||!this._config)return c;let e={rows:10,scanner:"auto",show_input:!0,show_actions:!0,...this._config};return a`<ha-form
      .hass=${this.hass}
      .data=${e}
      .schema=${oe}
      .computeLabel=${t=>ae[t.name]??t.name}
      .computeHelper=${t=>ce[t.name]}
      @value-changed=${this.changed}
    ></ha-form>`}changed(e){e.stopPropagation();let t={...e.detail.value,type:`custom:${y}`};for(let r of["title","shortcut"])t[r]||delete t[r];this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:t},bubbles:!0,composed:!0}))}};U.properties={hass:{attribute:!1},_config:{state:!0}};customElements.get(y)||customElements.define(y,q);customElements.get(`${y}-editor`)||customElements.define(`${y}-editor`,U);var G=window;G.customCards=G.customCards||[];G.customCards.some(s=>s.type===y)||G.customCards.push({type:y,name:"Kroger Restock scanner",description:"Scan or type groceries onto the Kroger Restock list and fix recent additions.",preview:!0,documentationURL:"https://github.com/thrivestorm2/ha-kroger-restock#restock-scanner-card"});
/*! Bundled license information:

@lit/reactive-element/css-tag.js:
  (**
   * @license
   * Copyright 2019 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

@lit/reactive-element/reactive-element.js:
lit-html/lit-html.js:
lit-element/lit-element.js:
  (**
   * @license
   * Copyright 2017 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)

lit-html/is-server.js:
  (**
   * @license
   * Copyright 2022 Google LLC
   * SPDX-License-Identifier: BSD-3-Clause
   *)
*/
