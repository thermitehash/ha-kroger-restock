var j=globalThis,F=j.ShadowRoot&&(j.ShadyCSS===void 0||j.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Y=Symbol(),ue=new WeakMap,E=class{constructor(t,e,r){if(this._$cssResult$=!0,r!==Y)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(F&&t===void 0){let r=e!==void 0&&e.length===1;r&&(t=ue.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),r&&ue.set(e,t))}return t}toString(){return this.cssText}},me=s=>new E(typeof s=="string"?s:s+"",void 0,Y),y=(s,...t)=>{let e=s.length===1?s[0]:t.reduce((r,i,n)=>r+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+s[n+1],s[0]);return new E(e,s,Y)},fe=(s,t)=>{if(F)s.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let r=document.createElement("style"),i=j.litNonce;i!==void 0&&r.setAttribute("nonce",i),r.textContent=e.cssText,s.appendChild(r)}},J=F?s=>s:s=>s instanceof CSSStyleSheet?(t=>{let e="";for(let r of t.cssRules)e+=r.cssText;return me(e)})(s):s;var{is:De,defineProperty:Be,getOwnPropertyDescriptor:ze,getOwnPropertyNames:He,getOwnPropertySymbols:Ue,getPrototypeOf:je}=Object,V=globalThis,ge=V.trustedTypes,Fe=ge?ge.emptyScript:"",Ve=V.reactiveElementPolyfillSupport,R=(s,t)=>s,X={toAttribute(s,t){switch(t){case Boolean:s=s?Fe:null;break;case Object:case Array:s=s==null?s:JSON.stringify(s)}return s},fromAttribute(s,t){let e=s;switch(t){case Boolean:e=s!==null;break;case Number:e=s===null?null:Number(s);break;case Object:case Array:try{e=JSON.parse(s)}catch{e=null}}return e}},be=(s,t)=>!De(s,t),ye={attribute:!0,type:String,converter:X,reflect:!1,useDefault:!1,hasChanged:be};Symbol.metadata??=Symbol("metadata"),V.litPropertyMetadata??=new WeakMap;var b=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=ye){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let r=Symbol(),i=this.getPropertyDescriptor(t,r,e);i!==void 0&&Be(this.prototype,t,i)}}static getPropertyDescriptor(t,e,r){let{get:i,set:n}=ze(this.prototype,t)??{get(){return this[e]},set(o){this[e]=o}};return{get:i,set(o){let p=i?.call(this);n?.call(this,o),this.requestUpdate(t,p,r)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??ye}static _$Ei(){if(this.hasOwnProperty(R("elementProperties")))return;let t=je(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(R("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(R("properties"))){let e=this.properties,r=[...He(e),...Ue(e)];for(let i of r)this.createProperty(i,e[i])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[r,i]of e)this.elementProperties.set(r,i)}this._$Eh=new Map;for(let[e,r]of this.elementProperties){let i=this._$Eu(e,r);i!==void 0&&this._$Eh.set(i,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let r=new Set(t.flat(1/0).reverse());for(let i of r)e.unshift(J(i))}else t!==void 0&&e.push(J(t));return e}static _$Eu(t,e){let r=e.attribute;return r===!1?void 0:typeof r=="string"?r:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let r of e.keys())this.hasOwnProperty(r)&&(t.set(r,this[r]),delete this[r]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return fe(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,r){this._$AK(t,r)}_$ET(t,e){let r=this.constructor.elementProperties.get(t),i=this.constructor._$Eu(t,r);if(i!==void 0&&r.reflect===!0){let n=(r.converter?.toAttribute!==void 0?r.converter:X).toAttribute(e,r.type);this._$Em=t,n==null?this.removeAttribute(i):this.setAttribute(i,n),this._$Em=null}}_$AK(t,e){let r=this.constructor,i=r._$Eh.get(t);if(i!==void 0&&this._$Em!==i){let n=r.getPropertyOptions(i),o=typeof n.converter=="function"?{fromAttribute:n.converter}:n.converter?.fromAttribute!==void 0?n.converter:X;this._$Em=i;let p=o.fromAttribute(e,n.type);this[i]=p??this._$Ej?.get(i)??p,this._$Em=null}}requestUpdate(t,e,r,i=!1,n){if(t!==void 0){let o=this.constructor;if(i===!1&&(n=this[t]),r??=o.getPropertyOptions(t),!((r.hasChanged??be)(n,e)||r.useDefault&&r.reflect&&n===this._$Ej?.get(t)&&!this.hasAttribute(o._$Eu(t,r))))return;this.C(t,e,r)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:r,reflect:i,wrapped:n},o){r&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,o??e??this[t]),n!==!0||o!==void 0)||(this._$AL.has(t)||(this.hasUpdated||r||(e=void 0),this._$AL.set(t,e)),i===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[i,n]of this._$Ep)this[i]=n;this._$Ep=void 0}let r=this.constructor.elementProperties;if(r.size>0)for(let[i,n]of r){let{wrapped:o}=n,p=this[i];o!==!0||this._$AL.has(i)||p===void 0||this.C(i,void 0,n,p)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(r=>r.hostUpdate?.()),this.update(e)):this._$EM()}catch(r){throw t=!1,this._$EM(),r}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};b.elementStyles=[],b.shadowRootOptions={mode:"open"},b[R("elementProperties")]=new Map,b[R("finalized")]=new Map,Ve?.({ReactiveElement:b}),(V.reactiveElementVersions??=[]).push("2.1.2");var ne=globalThis,ve=s=>s,K=ne.trustedTypes,xe=K?K.createPolicy("lit-html",{createHTML:s=>s}):void 0,Ce="$lit$",x=`lit$${Math.random().toFixed(9).slice(2)}$`,Ae="?"+x,Ke=`<${Ae}>`,w=document,T=()=>w.createComment(""),M=s=>s===null||typeof s!="object"&&typeof s!="function",oe=Array.isArray,We=s=>oe(s)||typeof s?.[Symbol.iterator]=="function",Z=`[ 	
\f\r]`,P=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,$e=/-->/g,_e=/>/g,$=RegExp(`>|${Z}(?:([^\\s"'>=/]+)(${Z}*=${Z}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),we=/'/g,ke=/"/g,Ee=/^(?:script|style|textarea|title)$/i,ae=s=>(t,...e)=>({_$litType$:s,strings:t,values:e}),a=ae(1),pt=ae(2),ut=ae(3),k=Symbol.for("lit-noChange"),c=Symbol.for("lit-nothing"),Se=new WeakMap,_=w.createTreeWalker(w,129);function Re(s,t){if(!oe(s)||!s.hasOwnProperty("raw"))throw Error("invalid template strings array");return xe!==void 0?xe.createHTML(t):t}var Qe=(s,t)=>{let e=s.length-1,r=[],i,n=t===2?"<svg>":t===3?"<math>":"",o=P;for(let p=0;p<e;p++){let d=s[p],u,h,l=-1,f=0;for(;f<d.length&&(o.lastIndex=f,h=o.exec(d),h!==null);)f=o.lastIndex,o===P?h[1]==="!--"?o=$e:h[1]!==void 0?o=_e:h[2]!==void 0?(Ee.test(h[2])&&(i=RegExp("</"+h[2],"g")),o=$):h[3]!==void 0&&(o=$):o===$?h[0]===">"?(o=i??P,l=-1):h[1]===void 0?l=-2:(l=o.lastIndex-h[2].length,u=h[1],o=h[3]===void 0?$:h[3]==='"'?ke:we):o===ke||o===we?o=$:o===$e||o===_e?o=P:(o=$,i=void 0);let v=o===$&&s[p+1].startsWith("/>")?" ":"";n+=o===P?d+Ke:l>=0?(r.push(u),d.slice(0,l)+Ce+d.slice(l)+x+v):d+x+(l===-2?p:v)}return[Re(s,n+(s[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),r]},I=class s{constructor({strings:t,_$litType$:e},r){let i;this.parts=[];let n=0,o=0,p=t.length-1,d=this.parts,[u,h]=Qe(t,e);if(this.el=s.createElement(u,r),_.currentNode=this.el.content,e===2||e===3){let l=this.el.content.firstChild;l.replaceWith(...l.childNodes)}for(;(i=_.nextNode())!==null&&d.length<p;){if(i.nodeType===1){if(i.hasAttributes())for(let l of i.getAttributeNames())if(l.endsWith(Ce)){let f=h[o++],v=i.getAttribute(l).split(x),U=/([.?@])?(.*)/.exec(f);d.push({type:1,index:n,name:U[2],strings:v,ctor:U[1]==="."?te:U[1]==="?"?re:U[1]==="@"?ie:C}),i.removeAttribute(l)}else l.startsWith(x)&&(d.push({type:6,index:n}),i.removeAttribute(l));if(Ee.test(i.tagName)){let l=i.textContent.split(x),f=l.length-1;if(f>0){i.textContent=K?K.emptyScript:"";for(let v=0;v<f;v++)i.append(l[v],T()),_.nextNode(),d.push({type:2,index:++n});i.append(l[f],T())}}}else if(i.nodeType===8)if(i.data===Ae)d.push({type:2,index:n});else{let l=-1;for(;(l=i.data.indexOf(x,l+1))!==-1;)d.push({type:7,index:n}),l+=x.length-1}n++}}static createElement(t,e){let r=w.createElement("template");return r.innerHTML=t,r}};function S(s,t,e=s,r){if(t===k)return t;let i=r!==void 0?e._$Co?.[r]:e._$Cl,n=M(t)?void 0:t._$litDirective$;return i?.constructor!==n&&(i?._$AO?.(!1),n===void 0?i=void 0:(i=new n(s),i._$AT(s,e,r)),r!==void 0?(e._$Co??=[])[r]=i:e._$Cl=i),i!==void 0&&(t=S(s,i._$AS(s,t.values),i,r)),t}var ee=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:r}=this._$AD,i=(t?.creationScope??w).importNode(e,!0);_.currentNode=i;let n=_.nextNode(),o=0,p=0,d=r[0];for(;d!==void 0;){if(o===d.index){let u;d.type===2?u=new L(n,n.nextSibling,this,t):d.type===1?u=new d.ctor(n,d.name,d.strings,this,t):d.type===6&&(u=new se(n,this,t)),this._$AV.push(u),d=r[++p]}o!==d?.index&&(n=_.nextNode(),o++)}return _.currentNode=w,i}p(t){let e=0;for(let r of this._$AV)r!==void 0&&(r.strings!==void 0?(r._$AI(t,r,e),e+=r.strings.length-2):r._$AI(t[e])),e++}},L=class s{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,r,i){this.type=2,this._$AH=c,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=r,this.options=i,this._$Cv=i?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=S(this,t,e),M(t)?t===c||t==null||t===""?(this._$AH!==c&&this._$AR(),this._$AH=c):t!==this._$AH&&t!==k&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):We(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==c&&M(this._$AH)?this._$AA.nextSibling.data=t:this.T(w.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:r}=t,i=typeof r=="number"?this._$AC(t):(r.el===void 0&&(r.el=I.createElement(Re(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===i)this._$AH.p(e);else{let n=new ee(i,this),o=n.u(this.options);n.p(e),this.T(o),this._$AH=n}}_$AC(t){let e=Se.get(t.strings);return e===void 0&&Se.set(t.strings,e=new I(t)),e}k(t){oe(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,r,i=0;for(let n of t)i===e.length?e.push(r=new s(this.O(T()),this.O(T()),this,this.options)):r=e[i],r._$AI(n),i++;i<e.length&&(this._$AR(r&&r._$AB.nextSibling,i),e.length=i)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let r=ve(t).nextSibling;ve(t).remove(),t=r}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},C=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,r,i,n){this.type=1,this._$AH=c,this._$AN=void 0,this.element=t,this.name=e,this._$AM=i,this.options=n,r.length>2||r[0]!==""||r[1]!==""?(this._$AH=Array(r.length-1).fill(new String),this.strings=r):this._$AH=c}_$AI(t,e=this,r,i){let n=this.strings,o=!1;if(n===void 0)t=S(this,t,e,0),o=!M(t)||t!==this._$AH&&t!==k,o&&(this._$AH=t);else{let p=t,d,u;for(t=n[0],d=0;d<n.length-1;d++)u=S(this,p[r+d],e,d),u===k&&(u=this._$AH[d]),o||=!M(u)||u!==this._$AH[d],u===c?t=c:t!==c&&(t+=(u??"")+n[d+1]),this._$AH[d]=u}o&&!i&&this.j(t)}j(t){t===c?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},te=class extends C{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===c?void 0:t}},re=class extends C{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==c)}},ie=class extends C{constructor(t,e,r,i,n){super(t,e,r,i,n),this.type=5}_$AI(t,e=this){if((t=S(this,t,e,0)??c)===k)return;let r=this._$AH,i=t===c&&r!==c||t.capture!==r.capture||t.once!==r.once||t.passive!==r.passive,n=t!==c&&(r===c||i);i&&this.element.removeEventListener(this.name,this,r),n&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},se=class{constructor(t,e,r){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=r}get _$AU(){return this._$AM._$AU}_$AI(t){S(this,t)}};var Ge=ne.litHtmlPolyfillSupport;Ge?.(I,L),(ne.litHtmlVersions??=[]).push("3.3.3");var Pe=(s,t,e)=>{let r=e?.renderBefore??t,i=r._$litPart$;if(i===void 0){let n=e?.renderBefore??null;r._$litPart$=i=new L(t.insertBefore(T(),n),n,void 0,e??{})}return i._$AI(s),i};var ce=globalThis,m=class extends b{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=Pe(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return k}};m._$litElement$=!0,m.finalized=!0,ce.litElementHydrateSupport?.({LitElement:m});var Ye=ce.litElementPolyfillSupport;Ye?.({LitElement:m});(ce.litElementVersions??=[]).push("4.2.2");var de=["ean_13","ean_8","upc_a","upc_e"];async function Te(s){let t=globalThis.BarcodeDetector;if(t?.getSupportedFormats)try{let r=await t.getSupportedFormats();if(de.every(i=>r.includes(i)))return new t({formats:[...de]})}catch{}let e=await import("./chunks/ponyfill-H3WXH5GU.js");return e.prepareZXingModule({overrides:{locateFile:(r,i)=>r.endsWith(".wasm")?s:i+r}}),new e.BarcodeDetector({formats:[...de]})}var Je=200,Xe=3e3,O=class extends m{constructor(){super(...arguments);this.wasmUrl="";this.error="";this.cameras=[];this.cameraId="";this.busy=!1;this.lastCode="";this.lastAt=0}connectedCallback(){super.connectedCallback(),this.start()}disconnectedCallback(){super.disconnectedCallback(),this.stop()}async start(e){if(this.stopStream(),this.error="",!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){this.error="The camera needs a secure (https) connection, for example Home Assistant Cloud. Type the barcode instead.";return}try{this.stream=await navigator.mediaDevices.getUserMedia({audio:!1,video:e?{deviceId:{exact:e}}:{facingMode:{ideal:"environment"},width:{ideal:1280}}})}catch(n){this.error=`Can't open the camera: ${n.message||n}. Check the camera permission.`;return}await this.updateComplete;let r=this.renderRoot.querySelector("video");if(!r)return;r.srcObject=this.stream,await r.play().catch(()=>{});let i=this.stream.getVideoTracks()[0];this.cameraId=i?.getSettings().deviceId??"";try{let n=await navigator.mediaDevices.enumerateDevices();this.cameras=n.filter(o=>o.kind==="videoinput")}catch{this.cameras=[]}try{this.detector??=await Te(this.wasmUrl)}catch(n){this.error=`Barcode reader failed to load: ${n.message||n}`;return}this.timer=window.setInterval(()=>{this.tick(r)},Je)}async tick(e){if(!(this.busy||!this.detector||e.readyState<2)){this.busy=!0;try{let i=(await this.detector.detect(e))[0]?.rawValue,n=Date.now();i&&(i!==this.lastCode||n-this.lastAt>Xe)&&(this.lastCode=i,this.lastAt=n,navigator.vibrate?.(60),this.onCode?.(i))}catch{}finally{this.busy=!1}}}stopStream(){this.timer!==void 0&&window.clearInterval(this.timer),this.timer=void 0,this.stream?.getTracks().forEach(e=>e.stop()),this.stream=void 0}stop(){this.stopStream()}close(){this.stop(),this.onClose?.()}render(){return a`
      <video playsinline muted></video>
      ${this.error?c:a`<div class="frame"></div>`}
      <div class="top">
        <button @click=${this.close} aria-label="Close scanner">✕ Done</button>
        ${this.cameras.length>1?a`<select
              aria-label="Camera"
              .value=${this.cameraId}
              @change=${e=>this.start(e.target.value)}
            >
              ${this.cameras.map((e,r)=>a`<option value=${e.deviceId} ?selected=${e.deviceId===this.cameraId}>
                    ${e.label||`Camera ${r+1}`}
                  </option>`)}
            </select>`:c}
      </div>
      <div class="bottom">
        ${this.error?a`<div class="msg error" role="alert">${this.error}</div>`:this.message?a`<div class="msg ${this.message.tone}" role="status">${this.message.text}</div>`:a`<div class="hint">Aim at the barcode. Keep scanning; tap Done when finished.</div>`}
      </div>
    `}};O.properties={message:{attribute:!1},error:{state:!0},cameras:{state:!0},cameraId:{state:!0}},O.styles=y`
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
  `;customElements.get("kroger-restock-camera")||customElements.define("kroger-restock-camera",O);var N=5,Ze=4e3;function et(s){return!("price"in s)&&!("image_url"in s)&&!("aisle"in s)}function tt(s){return typeof s=="number"?`$${s.toFixed(2)}`:""}var q=class extends m{constructor(){super(...arguments);this.results=[];this.query="";this.busy=!1;this.error="";this.searched=!1;this.confirmRemove=!1;this.brokenImages=new Set;this.keyHandler=e=>{e.key==="Escape"&&this.close()}}get recommended(){return this.results.find(e=>e.recommended&&e.in_stock!==!1)}connectedCallback(){super.connectedCallback(),this.results=(this.item.candidates??[]).slice(0,N),this.query=this.item.status==="unmatched"&&/^\d+$/.test(this.item.name)?"":this.item.name,document.addEventListener("keydown",this.keyHandler)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("keydown",this.keyHandler),window.clearTimeout(this.confirmTimer)}firstUpdated(){this.results.length?this.query.trim()&&this.results.some(et)&&this.refreshStale():this.renderRoot.querySelector("input")?.focus()}async refreshStale(){this.busy=!0;try{let r=((await this.callService("search_products",{query:this.query.trim(),limit:N})).products??[]).slice(0,N);r.length&&this.isConnected&&(this.results=r)}catch{}finally{this.busy=!1}}imageFailed(e){this.brokenImages=new Set([...this.brokenImages,e])}close(){this.remove(),this.onClose?.()}finish(){this.remove()}skip(){this.remove(),this.onSkip?.()}async search(){let e=this.query.trim();if(!(!e||this.busy)){this.busy=!0,this.error="";try{let r=await this.callService("search_products",{query:e,limit:N});this.results=(r.products??[]).slice(0,N),this.searched=!0}catch(r){this.error=r?.message||String(r)}finally{this.busy=!1}}}async pick(e){if(!this.busy){this.busy=!0,this.error="";try{let r=await this.callService("resolve_item",{item_id:this.item.item_id,product_id:e.product_id});this.finish(),this.onDone?.(r,"resolve")}catch(r){this.error=r?.message||String(r)}finally{this.busy=!1}}}async removeItem(){if(!this.confirmRemove){this.confirmRemove=!0,window.clearTimeout(this.confirmTimer),this.confirmTimer=window.setTimeout(()=>this.confirmRemove=!1,Ze);return}this.busy=!0;try{let e=await this.callService("set_quantity",{item_id:this.item.item_id,quantity:0});this.finish(),this.onDone?.(e,"remove")}catch(e){this.error=e?.message||String(e)}finally{this.busy=!1}}render(){let e=this.item;return a`
      <div class="backdrop" @click=${this.close}></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="title">
        <header>
          <div>
            <h2 id="title">
              Pick the right product${this.progress&&this.progress.total>1?a`<span class="progress">${this.progress.index} of ${this.progress.total}</span>`:c}
            </h2>
            <div class="for">
              for “${e.name}”${e.quantity>1?a` ×${e.quantity}`:c}
            </div>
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
                ${this.searched?"No products found. Try other words.":e.status==="unmatched"?"This barcode isn't in the Kroger catalog. Search by name to pick the product.":"No matches yet. Search by name."}
              </div>`}
        </div>
        ${this.recommended?a`<div class="confirm-row">
              <button class="use" @click=${()=>this.pick(this.recommended)} ?disabled=${this.busy}>
                Use ${this.recommended.name}
              </button>
            </div>`:c}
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
    `}renderMatch(e){let r=[e.brand&&!e.name.toLowerCase().includes(e.brand.toLowerCase())?e.brand:"",e.size].filter(Boolean).join(" \xB7 "),i=[tt(e.price),e.aisle].filter(Boolean).join(" \xB7 "),n=["match",e.recommended?"recommended":"",e.in_stock===!1?"unavailable":""].join(" ");return a`<button class=${n} @click=${()=>this.pick(e)} ?disabled=${this.busy}>
      ${e.image_url&&!this.brokenImages.has(e.image_url)?a`<img
            src=${e.image_url}
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            @error=${()=>this.imageFailed(e.image_url)}
          />`:a`<span class="noimg" aria-hidden="true"></span>`}
      <span class="text">
        ${e.recommended?a`<span class="badge">Recommended</span>`:c}
        <span class="name">${e.name}</span>
        ${r?a`<span class="details">${r}</span>`:c}
        ${e.reason?a`<span class="reason">${e.reason}</span>`:c}
        <span class="meta">
          ${i}${e.in_stock===!1?a`<span class="oos">Out of stock</span>`:c}
        </span>
      </span>
      <span class="pick">Pick</span>
    </button>`}};q.properties={item:{attribute:!1},results:{state:!0},query:{state:!0},busy:{state:!0},error:{state:!0},searched:{state:!0},confirmRemove:{state:!0},brokenImages:{state:!0}},q.styles=y`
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
    button.match {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      text-align: left;
      padding: 10px 8px;
      border: none;
      border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      background: transparent;
      border-radius: 0;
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
  `;customElements.get("kroger-restock-fix")||customElements.define("kroger-restock-fix",q);function B(s,t){if(s.result===void 0&&s.count!==void 0)return le(s);switch(s.result){case"skipped":return{text:`Skipped: ${t}`,tone:"info"};case"added":return s.error?{text:`Added ${s.added??1} more, cart push pending: ${t}`,tone:"warning"}:s.pushed===!1?{text:`Added ${s.added??1} more, not in the cart yet: ${t}`,tone:"info"}:{text:`Added ${s.added??1} more: ${t}`,tone:"success"};case"linked":return{text:`Linked to pantry: ${t}`,tone:"success"};case"have_it":return{text:`Have it: ${t}`,tone:"success"};case"ordered":return{text:`Ordering: ${t}`,tone:"success"};case"in_pantry":return{text:`In pantry: ${t}`,tone:"success"};case"waiting":return{text:`Still needs a decision: ${t}`,tone:"warning"};default:return{text:s.error||`Done: ${t}`,tone:s.error?"error":"info"}}}function le(s){let t=Number(s.count??0);if(!t)return{text:"Nothing waiting for a pantry link",tone:"info"};let e=Number(s.waiting??0);return{text:`Ordered ${Number(s.ordered??0)} of ${t}`+(e?` \xB7 ${e} still need a product choice (Fix)`:""),tone:e?"warning":"success"}}var D=class extends m{constructor(){super(...arguments);this.mode="check";this.bulkCount=0;this.confirmBulk=!1;this.found=[];this.query="";this.busy=!1;this.error="";this.searched=!1;this.keyHandler=e=>{e.key==="Escape"&&this.close()}}connectedCallback(){super.connectedCallback(),this.query=this.item.tandoor?.search||this.item.tandoor?.food||this.item.name,document.addEventListener("keydown",this.keyHandler)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("keydown",this.keyHandler)}firstUpdated(){this.mode==="link"&&this.query.trim()&&this.search()}close(){this.remove(),this.onClose?.()}skipForNow(){this.remove(),this.onSkip?.()}finish(e){this.remove(),this.onDone?.(e)}async search(){let e=this.query.trim();if(!(!e||this.busy)){this.busy=!0,this.error="";try{let r=await this.callService("search_pantry",{query:e});this.found=(r.products??[]).slice(0,10),this.searched=!0}catch(r){this.error=r?.message||String(r)}finally{this.busy=!1}}}async orderAll(){if(!this.confirmBulk){this.confirmBulk=!0;return}this.confirmBulk=!1,await this.run("order_not_in_pantry",{})}async link(e){await this.run("link_pantry",{item_id:this.item.item_id,grocy_product_id:e.id})}async decide(e){if(this.mode==="cart"){await this.cart(e==="skip"?"skip":"add_more");return}await this.run("pantry_decision",{item_id:this.item.item_id,decision:e})}async cart(e){await this.run("already_in_cart_decision",{item_id:this.item.item_id,decision:e})}async run(e,r){if(!this.busy){this.busy=!0,this.error="";try{this.finish(await this.callService(e,r))}catch(i){this.error=i?.message||String(i)}finally{this.busy=!1}}}render(){let e=this.mode==="cart"?this.item.already_in_cart:void 0,r=e?{food:e.food,note:e.note,pantry:e.text,checked:null}:this.item.tandoor??{},i=this.mode==="link"?"Link to pantry item":this.mode==="cart"?"Already in cart":"Check pantry",n=this.progress&&this.progress.total>1?a`<span class="progress">${this.progress.index} of ${this.progress.total}</span>`:c;return a`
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
        ${this.mode==="link"?this.renderLink():this.mode==="cart"?this.renderCart():this.renderCheck()}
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
    </div>`}renderCart(){let e=this.item.already_in_cart?.quantity??1;return a`<div class="choices">
      <button class="primary" @click=${()=>this.cart("add_more")} ?disabled=${this.busy}>
        Add ${e} more
      </button>
    </div>`}renderLink(){return a`
      <form
        class="search"
        @submit=${e=>{e.preventDefault(),this.search()}}
      >
        <input
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          .value=${this.query}
          @input=${e=>this.query=e.target.value}
          placeholder="Search your pantry (Grocy)"
          aria-label="Search pantry"
        />
        <button type="submit" ?disabled=${!this.query.trim()||this.busy}>Search</button>
      </form>
      <div class="list" aria-busy=${this.busy?"true":"false"}>
        ${this.found.length?this.found.map(e=>a`<button class="match" @click=${()=>this.link(e)} ?disabled=${this.busy}>
                <span class="text"
                  ><span class="name">${e.name}</span>${e.stock_unit?a`<span class="details">Counted in ${e.stock_unit}</span>`:c}</span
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
    `}};D.properties={item:{attribute:!1},mode:{attribute:!1},found:{state:!0},query:{state:!0},busy:{state:!0},error:{state:!0},searched:{state:!0},confirmBulk:{state:!0}},D.styles=y`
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
  `;customElements.get("kroger-restock-pantry")||customElements.define("kroger-restock-pantry",D);function he(s){return s?.auth?.external}function Me(s,t=window){let e=he(s);return!!(e?.config?.hasBarCodeScanner&&typeof e.fireMessage=="function"&&typeof t.externalBus=="function")}var W=class{constructor(t,e=window){this.bus=t;this.win=e}get open(){return this.wrapper!==void 0}start(t){this.open&&this.restore(),this.options=t,this.original=this.win.externalBus;let e=this.original;this.wrapper=r=>{try{this.inspect(typeof r=="string"?JSON.parse(r):r)}catch{}return e(r)},this.win.externalBus=this.wrapper,this.bus.fireMessage({type:"bar_code/scan",payload:{title:t.title,description:t.description,...t.alternativeLabel?{alternative_option_label:t.alternativeLabel}:{}}})}notify(t){this.open&&this.bus.fireMessage({type:"bar_code/notify",payload:{message:t}})}close(){this.open&&(this.bus.fireMessage({type:"bar_code/close"}),this.restore())}inspect(t){if(!(!t||t.type!=="command")){if(t.command==="bar_code/scan_result"){let e=t.payload??{};typeof e.rawValue=="string"&&this.options?.onCode(e.rawValue,String(e.format??"unknown"))}else if(t.command==="bar_code/aborted"){let e=String(t.payload?.reason??"canceled"),r=this.options;this.restore(),r?.onClose(e)}}}restore(){this.wrapper&&this.win.externalBus===this.wrapper&&this.original&&(this.win.externalBus=this.original),this.wrapper=void 0,this.original=void 0,this.options=void 0}};function z(s){let t=s.name??"";switch(s.result){case"in_cart":{let e=[t,s.size].filter(Boolean).join(" ");return s.aisle&&(e+=` \xB7 ${s.aisle}`),s.already_in_cart?{text:`\u2713 In cart (recorded): ${e}`,tone:"success"}:s.pushed===!1?{text:`\u2713 On list, cart push pending: ${e}`,tone:"warning"}:{text:`\u2713 In cart: ${e}`,tone:"success"}}case"waiting":return{text:`\u23F3 Waiting on stock: ${t}`,tone:"info"};case"unmatched":return{text:`? Unknown code ${s.upc||t} (added for you to fix)`,tone:"warning"};case"needs_review":return{text:`\u2022 Needs review: ${t}`,tone:"warning"};case"duplicate":return s.debounced?{text:"Already scanned",tone:"info"}:{text:`\u21BA Already on list (qty ${s.quantity}): ${t}`,tone:"info"};case"already_in_cart":return{text:`\u21BA ${s.message||"Already in cart"}: ${t} (Add more or Skip)`,tone:"warning"};case"ignored":return{text:`\u2298 ${s.message||"Ignored"}`,tone:"warning"};default:return{text:s.error||"Done",tone:s.error?"error":"info"}}}function Q(s){return s.warning?{text:`\u26A0 ${s.warning}`,tone:"warning"}:s.result==="removed"?{text:`Removed: ${s.name}`,tone:"info"}:s.error?{text:`Quantity ${s.quantity} saved; cart push pending: ${s.name}`,tone:"warning"}:{text:`${s.name}: \xD7${s.quantity}`,tone:"success"}}function Ie(s){let t=s.trim();if(!t)return null;if(/https?:\/\//i.test(t))return{kind:"url",value:t};let e=t.replace(/[\s-]/g,"");return/^\d{4,14}$/.test(e)?{kind:"upc",value:e}:{kind:"name",value:t}}function Le(s,t=Date.now()){if(!s)return"";let e=Date.parse(s);if(Number.isNaN(e))return"";let r=Math.max(0,Math.round((t-e)/1e3));if(r<45)return"just now";let i=Math.round(r/60);if(i<60)return`${i} min ago`;let n=Math.round(i/60);return n<24?`${n} h ago`:`${Math.round(n/24)} d ago`}var g="kroger-restock-card",rt="kroger_restock",Oe=4e3,it=3e3,pe={link_pantry:"link",check_pantry:"check"};function st(){try{let s=new URL(import.meta.url);return{base:s.href.slice(0,s.href.lastIndexOf("/")+1).split("?")[0],version:s.searchParams.get("v")??""}}catch{return{base:"/kroger_restock_frontend/",version:""}}}function Ne(s){window.dispatchEvent(new CustomEvent("haptic",{detail:s}))}var A=class extends m{constructor(){super(...arguments);this._busy=!1;this._text="";this._confirmBulk=!1;this._scanning=!1;this.queue=Promise.resolve();this.lastCode="";this.lastCodeAt=0}static getConfigElement(){return document.createElement(`${g}-editor`)}static getStubConfig(e){return{entity:qe(e)??"",rows:10}}setConfig(e){if(!e)throw new Error("Invalid configuration");this._config={rows:10,scanner:"auto",show_input:!0,show_actions:!0,...e}}getCardSize(){return 2+Math.min(this.items.length,this._config?.rows??10)}getGridOptions(){return{columns:12,min_columns:6,rows:"auto"}}connectedCallback(){super.connectedCallback(),this.clock=window.setInterval(()=>this.requestUpdate(),3e4)}disconnectedCallback(){super.disconnectedCallback(),window.clearInterval(this.clock),window.clearTimeout(this.confirmTimer),this.native?.close(),this.closeCamera()}shouldUpdate(e){if(!e.has("hass")||e.size>1)return!0;let r=e.get("hass"),i=this.entityId;return!r||!i||r.states[i]!==this.hass.states[i]}get entityId(){return this._config?.entity||qe(this.hass)}get stateObj(){let e=this.entityId;return e?this.hass?.states?.[e]:void 0}get items(){let e=this.stateObj?.attributes?.items;return Array.isArray(e)?e:[]}get notInPantryCount(){return Number(this.stateObj?.attributes?.not_in_pantry_count??0)}get needsFix(){let e=this.stateObj?.attributes?.needs_fix;return Array.isArray(e)?e:[]}get entryId(){return this.stateObj?.attributes?.config_entry_id}get scannerKind(){let e=this._config?.scanner??"auto";if(e==="off")return null;let r=Me(this.hass);return e==="app"?r?"app":null:e==="camera"?"camera":r?"app":"camera"}async callService(e,r){let i={...r};return this.entryId&&(i.config_entry_id=this.entryId),(await this.hass.connection.sendMessagePromise({type:"call_service",domain:rt,service:e,service_data:i,return_response:!0}))?.response??{}}show(e){this._line=e,Ne(e.tone==="success"?"success":e.tone==="error"?"failure":"warning")}showError(e){let r={text:e?.message||String(e),tone:"error"};return this.show(r),r}enqueue(e){let r=this.queue.then(e,e);return this.queue=r.catch(()=>{}),r}async scanCode(e){let r=Date.now();if(!(e===this.lastCode&&r-this.lastCodeAt<it))return this.lastCode=e,this.lastCodeAt=r,this.enqueue(async()=>{this._busy=!0;try{let i=z(await this.callService("scan_upc",{upc:e,source:"card"}));return this.show(i),i}catch(i){return this.showError(i)}finally{this._busy=!1}})}async submitText(){let e=this._text,r=Ie(e);r&&(this._text="",await this.enqueue(async()=>{this._busy=!0;try{let i;r.kind==="url"?i=await this.callService("scan_upc",{url:r.value,source:"card"}):r.kind==="upc"?i=await this.callService("scan_upc",{upc:r.value,source:"card"}):i=await this.callService("add_item",{name:r.value,source:"card"}),this.show(z(i))}catch(i){this.showError(i),this._text||(this._text=e)}finally{this._busy=!1}}))}startScan(){let e=this.scannerKind;e==="app"?this.startNative():e==="camera"&&this.openCamera()}startNative(){let e=he(this.hass);e&&(this.native??=new W(e),this._scanning=!0,this.native.start({title:"Scan groceries",description:"Aim at the barcode. Keep scanning; close when you're done.",alternativeLabel:"Type it instead",onCode:r=>{this.scanCode(r).then(i=>{i&&this.native?.notify(i.text)})},onClose:r=>{this._scanning=!1,r==="alternative_options"&&this.updateComplete.then(()=>this.renderRoot.querySelector("input")?.focus())}}))}openCamera(){if(this.camera)return;let{base:e,version:r}=st(),i=document.createElement("kroger-restock-camera");i.wasmUrl=`${e}zxing_reader.wasm${r?`?v=${r}`:""}`,i.onCode=n=>{this.scanCode(n).then(o=>{o&&this.camera&&(this.camera.message=o)})},i.onClose=()=>this.closeCamera(),document.body.appendChild(i),this.camera=i,this._scanning=!0}closeCamera(){this.camera?.remove(),this.camera=void 0,this._scanning=!1}async setQuantity(e,r){if(r<1&&this._confirmRemove!==e.item_id){this._confirmRemove=e.item_id,window.clearTimeout(this.confirmTimer),this.confirmTimer=window.setTimeout(()=>this._confirmRemove=void 0,Oe),Ne("light");return}this._confirmRemove=void 0,await this.enqueue(async()=>{this._busy=!0;try{this.show(Q(await this.callService("set_quantity",{item_id:e.item_id,quantity:r})))}catch(i){this.showError(i)}finally{this._busy=!1}})}undo(e){return this.setQuantity(e,e.quantity-(e.added??1))}openFix(e,r){document.querySelector("kroger-restock-fix")?.remove();let i=document.createElement("kroger-restock-fix");return i.item=e,i.progress=r,i.callService=(n,o)=>this.callService(n,o),i.onDone=(n,o)=>this.show(o==="remove"?Q(n):z(n)),document.body.appendChild(i),i}openPantry(e,r,i){document.querySelector("kroger-restock-pantry")?.remove();let n=document.createElement("kroger-restock-pantry");return n.item=e,n.mode=i??(e.already_in_cart?"cart":pe[e.status]??"check"),n.progress=r,n.bulkCount=this.notInPantryCount,n.callService=(o,p)=>this.callService(o,p),n.onDone=o=>this.show(B(o,e.name)),document.body.appendChild(n),n}openDecision(e,r){return e.already_in_cart||e.status in pe?this.openPantry(e,r):this.openFix(e,r)}async pantryDecision(e,r){await this.enqueue(async()=>{this._busy=!0;try{this.show(B(await this.callService("pantry_decision",{item_id:e.item_id,decision:r}),e.name))}catch(i){this.showError(i)}finally{this._busy=!1}})}async orderAllNotInPantry(){if(!this._confirmBulk){this._confirmBulk=!0,window.clearTimeout(this.confirmTimer),this.confirmTimer=window.setTimeout(()=>this._confirmBulk=!1,Oe);return}this._confirmBulk=!1,await this.enqueue(async()=>{this._busy=!0;try{this.show(le(await this.callService("order_not_in_pantry",{})))}catch(e){this.showError(e)}finally{this._busy=!1}})}async alreadyInCart(e,r){await this.enqueue(async()=>{this._busy=!0;try{let i=await this.callService("already_in_cart_decision",{item_id:e.item_id,decision:r});this.show(B(i,e.name))}catch(i){this.showError(i)}finally{this._busy=!1}})}fixAll(){let e=this.needsFix.map(o=>o.item_id),r=e.length,i=0,n=()=>{let o=new Map(this.needsFix.map(h=>[h.item_id,h]));for(;e.length&&!o.has(e[0]);)e.shift(),i+=1;let p=e.shift();if(p===void 0)return;i+=1;let d=o.get(p);if(d.already_in_cart||d.status in pe){let h=this.openPantry(d,{index:i,total:r});h.onDone=l=>{this.show(B(l,d.name)),n()},h.onSkip=n;return}let u=this.openFix(d,{index:i,total:r});u.onDone=(h,l)=>{this.show(l==="remove"?Q(h):z(h)),n()},u.onSkip=n};n()}render(){if(!this._config||!this.hass)return c;let e=this._config,r=this.stateObj,i=this.scannerKind,n=this.items.slice(0,e.rows??10);return a`
      <ha-card .header=${e.title||void 0}>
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
          ${e.shortcut?a`<a
                class="scan secondary"
                href=${`shortcuts://run-shortcut?name=${encodeURIComponent(e.shortcut)}`}
                aria-label="Run the iPhone Shortcut"
                ><ha-icon icon="mdi:apple-ios"></ha-icon><span>Shortcut</span></a
              >`:c}
          ${e.show_input?a`<form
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
    `}renderConnections(){let e=this.stateObj?.attributes?.connections;if(!e||!e.tandoor?.configured&&!e.grocy?.configured)return c;let r=n=>{if(!n)return"never";let o=new Date(n);return Number.isNaN(o.getTime())?"never":o.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})},i=[];if(e.tandoor?.configured){let n=e.tandoor.last_counts,o=n?` \xB7 ${n.imported} new, ${n.in_pantry} in pantry, ${n.ordered} ordered, ${n.waiting} waiting`:"";i.push(a`<div class=${e.tandoor.error?"conn error":"conn"}>
          Tandoor: ${e.tandoor.error?`can't connect (${e.tandoor.error})`:`imported ${r(e.tandoor.last_import)}${o}`}
        </div>`)}return e.grocy?.configured&&i.push(a`<div class=${e.grocy.error?"conn error":"conn"}>
          Pantry: ${e.grocy.error?`Grocy didn't answer (${e.grocy.error})`:`checked ${r(e.grocy.last_check)}`}
        </div>`),a`<div class="connections">${i}</div>`}renderBulkButton(){let e=this.notInPantryCount;return e?a`<button
      class="bulk ${this._confirmBulk?"confirm":""}"
      @click=${this.orderAllNotInPantry}
      ?disabled=${this._busy}
      title="Order every item still waiting for a pantry link"
    >
      <ha-icon icon="mdi:cart-arrow-down"></ha-icon>
      <span>${this._confirmBulk?`Order ${e} item${e===1?"":"s"}?`:`Order all not in pantry (${e})`}</span>
    </button>`:c}renderFixButton(){let e=this.needsFix.length;return a`<button
      class="fixall"
      @click=${this.fixAll}
      ?disabled=${e===0}
      aria-label=${e?`Fix ${e} item${e===1?"":"s"} that need a product picked`:"Nothing to fix"}
      title=${e?"Pick the right product for items that need review":"Nothing needs fixing"}
    >
      <ha-icon icon="mdi:auto-fix"></ha-icon><span>Fix</span>${e?a`<span class="badge">${e>99?"99+":e}</span>`:c}
    </button>`}renderRow(e){let r=this._config.show_actions,i=e.status==="needs_review"||e.status==="unmatched",n=e.tandoor,o=e.already_in_cart,p=["link_pantry","check_pantry","in_pantry"].includes(e.status),d=!!n&&(n.pantry_state==="not_in_pantry"||n.pantry_link==="auto"),u=e.status==="link_pantry"?"Link":e.status==="check_pantry"?"Check":"",h=this._confirmRemove===e.item_id,l=[e.name,e.size?`(${e.size})`:""].filter(Boolean).join(" "),f=e.status==="in_cart"&&/out of stock/i.test(e.status_text??"");return a`<li class="row status-${e.status} ${f?"out-now":""}">
      <div class="main">
        <div class="name">
          <span>${l}</span>${e.quantity>1?a`<span class="qty">×${e.quantity}</span>`:c}
        </div>
        <div class="sub">
          ${e.status_text??e.status}${e.at?a` · ${Le(e.at)}`:c}
        </div>
        ${n?a`<div class="tandoor">
              <span class="chip">Tandoor</span>${n.note?a`<span class="note">${n.note}</span>`:c}${n.checked?a`<span class="checked">${n.checked}</span>`:c}
            </div>`:c}
        ${n&&n.pantry&&!p?a`<div class="pantry-line">
              <span class="pantry-text">${n.pantry}</span>${d?a`<button class="link" @click=${()=>this.openPantry(e,void 0,"link")}>Link</button>`:c}
            </div>`:c}
        ${n?.kroger&&p?a`<div class="recommended">
              <span class="label">Recommended:</span> ${n.kroger.name}${n.kroger.reason?a` <span class="reason">· ${n.kroger.reason}</span>`:c}
            </div>`:c}
        ${o?a`<div class="incart">
              <span class="chip">Tandoor</span><span class="incart-text">${o.text}</span>${o.note?a`<span class="note">${o.note}</span>`:c}
            </div>`:c}
        ${r&&o?a`<div class="inline-actions">
              <button class="text" @click=${()=>this.alreadyInCart(e,"add_more")} ?disabled=${this._busy}>
                Add more
              </button>
              <button class="text" @click=${()=>this.alreadyInCart(e,"skip")} ?disabled=${this._busy}>
                Skip
              </button>
            </div>`:c}
        ${r&&e.status==="in_pantry"?a`<div class="inline-actions">
              <button class="text" @click=${()=>this.pantryDecision(e,"have_it")} ?disabled=${this._busy}>
                Have it
              </button>
              <button class="text" @click=${()=>this.pantryDecision(e,"order")} ?disabled=${this._busy}>
                Order anyway
              </button>
            </div>`:c}
      </div>
      ${r?a`<div class="actions">
            ${e.can_undo?a`<button class="text" @click=${()=>this.undo(e)} ?disabled=${this._busy}>
                  Undo +${e.added??1}
                </button>`:c}
            ${i?a`<button class="text" @click=${()=>this.openFix(e)}>
                  ${e.status==="needs_review"&&n?"Choose":"Fix"}
                </button>`:c}
            ${u?a`<button class="text" @click=${()=>this.openPantry(e)}>${u}</button>`:c}

            <button
              class="icon ${h?"confirm":""}"
              @click=${()=>this.setQuantity(e,e.quantity-1)}
              ?disabled=${this._busy}
              aria-label=${e.quantity>1?`One less ${e.name}`:`Remove ${e.name}`}
            >
              ${h?a`<span>Remove?</span>`:a`<ha-icon icon=${e.quantity>1?"mdi:minus":"mdi:delete-outline"}></ha-icon>`}
            </button>
            <button
              class="icon"
              @click=${()=>this.setQuantity(e,e.quantity+1)}
              ?disabled=${this._busy||e.quantity>=99}
              aria-label=${`One more ${e.name}`}
            >
              <ha-icon icon="mdi:plus"></ha-icon>
            </button>
          </div>`:c}
    </li>`}};A.properties={hass:{attribute:!1},_config:{state:!0},_line:{state:!0},_busy:{state:!0},_text:{state:!0},_confirmRemove:{state:!0},_confirmBulk:{state:!0},_scanning:{state:!0}},A.styles=y`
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
  `;function qe(s){if(s?.states)return Object.keys(s.states).find(t=>{let e=s.states[t]?.attributes;return t.startsWith("sensor.")&&Array.isArray(e?.items)&&"todo_entity_id"in(e??{})})}var nt=[{name:"entity",selector:{entity:{domain:"sensor",integration:"kroger_restock"}}},{name:"title",selector:{text:{}}},{name:"rows",selector:{number:{min:1,max:25,mode:"box"}}},{name:"scanner",selector:{select:{mode:"dropdown",options:[{value:"auto",label:"Automatic (app scanner, else camera)"},{value:"app",label:"Home Assistant app scanner only"},{value:"camera",label:"Browser camera only"},{value:"off",label:"No scan button"}]}}},{name:"show_input",selector:{boolean:{}}},{name:"show_actions",selector:{boolean:{}}},{name:"shortcut",selector:{text:{}}}],ot={entity:"Recently scanned sensor",title:"Title (optional)",rows:"Items to show",scanner:"Scan button",show_input:"Show the text field (barcode, name or link)",show_actions:"Show \u2212 / + / undo buttons",shortcut:"iPhone Shortcut to run (optional, name)"},at={shortcut:"Adds a button that runs this Shortcut, e.g. Grocery scan. Leave empty for none."},H=class extends m{setConfig(t){this._config=t}render(){if(!this.hass||!this._config)return c;let t={rows:10,scanner:"auto",show_input:!0,show_actions:!0,...this._config};return a`<ha-form
      .hass=${this.hass}
      .data=${t}
      .schema=${nt}
      .computeLabel=${e=>ot[e.name]??e.name}
      .computeHelper=${e=>at[e.name]}
      @value-changed=${this.changed}
    ></ha-form>`}changed(t){t.stopPropagation();let e={...t.detail.value,type:`custom:${g}`};for(let r of["title","shortcut"])e[r]||delete e[r];this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:e},bubbles:!0,composed:!0}))}};H.properties={hass:{attribute:!1},_config:{state:!0}};customElements.get(g)||customElements.define(g,A);customElements.get(`${g}-editor`)||customElements.define(`${g}-editor`,H);var G=window;G.customCards=G.customCards||[];G.customCards.some(s=>s.type===g)||G.customCards.push({type:g,name:"Kroger Restock scanner",description:"Scan or type groceries onto the Kroger Restock list and fix recent additions.",preview:!0,documentationURL:"https://github.com/thrivestorm2/ha-kroger-restock#restock-scanner-card"});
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
