var e=globalThis,t=e.ShadowRoot&&(e.ShadyCSS===void 0||e.ShadyCSS.nativeShadow)&&`adoptedStyleSheets`in Document.prototype&&`replace`in CSSStyleSheet.prototype,n=Symbol(),r=new WeakMap,i=class{constructor(e,t,r){if(this._$cssResult$=!0,r!==n)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,n=this.t;if(t&&e===void 0){let t=n!==void 0&&n.length===1;t&&(e=r.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),t&&r.set(n,e))}return e}toString(){return this.cssText}},a=e=>new i(typeof e==`string`?e:e+``,void 0,n),o=(e,...t)=>new i(e.length===1?e[0]:t.reduce((t,n,r)=>t+(e=>{if(!0===e._$cssResult$)return e.cssText;if(typeof e==`number`)return e;throw Error(`Value passed to 'css' function must be a 'css' function result: `+e+`. Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.`)})(n)+e[r+1],e[0]),e,n),s=(n,r)=>{if(t)n.adoptedStyleSheets=r.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let t of r){let r=document.createElement(`style`),i=e.litNonce;i!==void 0&&r.setAttribute(`nonce`,i),r.textContent=t.cssText,n.appendChild(r)}},c=t?e=>e:e=>e instanceof CSSStyleSheet?(e=>{let t=``;for(let n of e.cssRules)t+=n.cssText;return a(t)})(e):e,{is:l,defineProperty:u,getOwnPropertyDescriptor:d,getOwnPropertyNames:f,getOwnPropertySymbols:p,getPrototypeOf:ee}=Object,m=globalThis,te=m.trustedTypes,ne=te?te.emptyScript:``,re=m.reactiveElementPolyfillSupport,h=(e,t)=>e,g={toAttribute(e,t){switch(t){case Boolean:e=e?ne:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e)}return e},fromAttribute(e,t){let n=e;switch(t){case Boolean:n=e!==null;break;case Number:n=e===null?null:Number(e);break;case Object:case Array:try{n=JSON.parse(e)}catch{n=null}}return n}},ie=(e,t)=>!l(e,t),ae={attribute:!0,type:String,converter:g,reflect:!1,useDefault:!1,hasChanged:ie};Symbol.metadata??=Symbol(`metadata`),m.litPropertyMetadata??=new WeakMap;var _=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=ae){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&u(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:i}=d(this.prototype,e)??{get(){return this[t]},set(e){this[t]=e}};return{get:r,set(t){let a=r?.call(this);i?.call(this,t),this.requestUpdate(e,a,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??ae}static _$Ei(){if(this.hasOwnProperty(h(`elementProperties`)))return;let e=ee(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(h(`finalized`)))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(h(`properties`))){let e=this.properties,t=[...f(e),...p(e)];for(let n of t)this.createProperty(n,e[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[e,n]of t)this.elementProperties.set(e,n)}this._$Eh=new Map;for(let[e,t]of this.elementProperties){let n=this._$Eu(e,t);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let e of n)t.unshift(c(e))}else e!==void 0&&t.push(c(e));return t}static _$Eu(e,t){let n=t.attribute;return!1===n?void 0:typeof n==`string`?n:typeof e==`string`?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return s(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&!0===n.reflect){let i=(n.converter?.toAttribute===void 0?g:n.converter).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(r):this.setAttribute(r,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let e=n.getPropertyOptions(r),i=typeof e.converter==`function`?{fromAttribute:e.converter}:e.converter?.fromAttribute===void 0?g:e.converter;this._$Em=r;let a=i.fromAttribute(t,e.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(e,t,n,r=!1,i){if(e!==void 0){let a=this.constructor;if(!1===r&&(i=this[e]),n??=a.getPropertyOptions(e),!((n.hasChanged??ie)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,n))))return;this.C(e,t,n)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:i},a){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,a??t??this[e]),!0!==i||a!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),!0===r&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[e,t]of this._$Ep)this[e]=t;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[t,n]of e){let{wrapped:e}=n,r=this[t];!0!==e||this._$AL.has(t)||r===void 0||this.C(t,void 0,n,r)}}let e=!1,t=this._$AL;try{(e=this.shouldUpdate(t))?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(t){throw e=!1,this._$EM(),t}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(e){}firstUpdated(e){}};_.elementStyles=[],_.shadowRootOptions={mode:`open`},_[h(`elementProperties`)]=new Map,_[h(`finalized`)]=new Map,re?.({ReactiveElement:_}),(m.reactiveElementVersions??=[]).push(`2.1.2`);var v=globalThis,y=e=>e,b=v.trustedTypes,oe=b?b.createPolicy(`lit-html`,{createHTML:e=>e}):void 0,se=`$lit$`,x=`lit$${Math.random().toFixed(9).slice(2)}$`,ce=`?`+x,le=`<${ce}>`,S=document,C=()=>S.createComment(``),w=e=>e===null||typeof e!=`object`&&typeof e!=`function`,T=Array.isArray,ue=e=>T(e)||typeof e?.[Symbol.iterator]==`function`,E=`[ 	
\f\r]`,D=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,O=/-->/g,de=/>/g,k=RegExp(`>|${E}(?:([^\\s"'>=/]+)(${E}*=${E}*(?:[^ 	
\r"'\`<>=]|("|')|))|$)`,`g`),A=/'/g,j=/"/g,M=/^(?:script|style|textarea|title)$/i,N=(e=>(t,...n)=>({_$litType$:e,strings:t,values:n}))(1),P=Symbol.for(`lit-noChange`),F=Symbol.for(`lit-nothing`),et=new WeakMap,I=S.createTreeWalker(S,129);function L(e,t){if(!T(e)||!e.hasOwnProperty(`raw`))throw Error(`invalid template strings array`);return oe===void 0?t:oe.createHTML(t)}var tt=(e,t)=>{let n=e.length-1,r=[],i,a=t===2?`<svg>`:t===3?`<math>`:``,o=D;for(let t=0;t<n;t++){let n=e[t],s,c,l=-1,u=0;for(;u<n.length&&(o.lastIndex=u,(c=o.exec(n))!==null);)u=o.lastIndex,o===D?c[1]===`!--`?o=O:c[1]===void 0?c[2]===void 0?c[3]!==void 0&&(o=k):(M.test(c[2])&&(i=RegExp(`</`+c[2],`g`)),o=k):o=de:o===k?c[0]===`>`?(o=i??D,l=-1):c[1]===void 0?l=-2:(l=o.lastIndex-c[2].length,s=c[1],o=c[3]===void 0?k:c[3]===`"`?j:A):o===j||o===A?o=k:o===O||o===de?o=D:(o=k,i=void 0);let d=o===k&&e[t+1].startsWith(`/>`)?` `:``;a+=o===D?n+le:l>=0?(r.push(s),n.slice(0,l)+se+n.slice(l)+x+d):n+x+(l===-2?t:d)}return[L(e,a+(e[n]||`<?>`)+(t===2?`</svg>`:t===3?`</math>`:``)),r]},R=class e{constructor({strings:t,_$litType$:n},r){let i;this.parts=[];let a=0,o=0,s=t.length-1,c=this.parts,[l,u]=tt(t,n);if(this.el=e.createElement(l,r),I.currentNode=this.el.content,n===2||n===3){let e=this.el.content.firstChild;e.replaceWith(...e.childNodes)}for(;(i=I.nextNode())!==null&&c.length<s;){if(i.nodeType===1){if(i.hasAttributes())for(let e of i.getAttributeNames())if(e.endsWith(se)){let t=u[o++],n=i.getAttribute(e).split(x),r=/([.?@])?(.*)/.exec(t);c.push({type:1,index:a,name:r[2],strings:n,ctor:r[1]===`.`?rt:r[1]===`?`?it:r[1]===`@`?at:V}),i.removeAttribute(e)}else e.startsWith(x)&&(c.push({type:6,index:a}),i.removeAttribute(e));if(M.test(i.tagName)){let e=i.textContent.split(x),t=e.length-1;if(t>0){i.textContent=b?b.emptyScript:``;for(let n=0;n<t;n++)i.append(e[n],C()),I.nextNode(),c.push({type:2,index:++a});i.append(e[t],C())}}}else if(i.nodeType===8){if(i.data===ce)c.push({type:2,index:a});else{let e=-1;for(;(e=i.data.indexOf(x,e+1))!==-1;)c.push({type:7,index:a}),e+=x.length-1}}a++}}static createElement(e,t){let n=S.createElement(`template`);return n.innerHTML=e,n}};function z(e,t,n=e,r){if(t===P)return t;let i=r===void 0?n._$Cl:n._$Co?.[r],a=w(t)?void 0:t._$litDirective$;return i?.constructor!==a&&(i?._$AO?.(!1),a===void 0?i=void 0:(i=new a(e))._$AT(e,n,r),r===void 0?n._$Cl=i:(n._$Co??=[])[r]=i),i!==void 0&&(t=z(e,i._$AS(e,t.values),i,r)),t}var nt=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??S).importNode(t,!0);I.currentNode=r;let i=I.nextNode(),a=0,o=0,s=n[0];for(;s!==void 0;){if(a===s.index){let t;s.type===2?t=new B(i,i.nextSibling,this,e):s.type===1?t=new s.ctor(i,s.name,s.strings,this,e):s.type===6&&(t=new ot(i,this,e)),this._$AV.push(t),s=n[++o]}a!==s?.index&&(i=I.nextNode(),a++)}return I.currentNode=S,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings===void 0?n._$AI(e[t]):(n._$AI(e,n,t),t+=n.strings.length-2)),t++}},B=class e{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=F,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=z(this,e,t),w(e)?e===F||e==null||e===``?(this._$AH!==F&&this._$AR(),this._$AH=F):e!==this._$AH&&e!==P&&this._(e):e._$litType$===void 0?e.nodeType===void 0?ue(e)?this.k(e):this._(e):this.T(e):this.$(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==F&&w(this._$AH)?this._$AA.nextSibling.data=e:this.T(S.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n==`number`?this._$AC(e):(n.el===void 0&&(n.el=R.createElement(L(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let e=new nt(r,this),n=e.u(this.options);e.p(t),this.T(n),this._$AH=e}}_$AC(e){let t=et.get(e.strings);return t===void 0&&et.set(e.strings,t=new R(e)),t}k(t){T(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,i=0;for(let a of t)i===n.length?n.push(r=new e(this.O(C()),this.O(C()),this,this.options)):r=n[i],r._$AI(a),i++;i<n.length&&(this._$AR(r&&r._$AB.nextSibling,i),n.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let t=y(e).nextSibling;y(e).remove(),e=t}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},V=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,i){this.type=1,this._$AH=F,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=i,n.length>2||n[0]!==``||n[1]!==``?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=F}_$AI(e,t=this,n,r){let i=this.strings,a=!1;if(i===void 0)e=z(this,e,t,0),(a=!w(e)||e!==this._$AH&&e!==P)&&(this._$AH=e);else{let r=e,o,s;for(e=i[0],o=0;o<i.length-1;o++)(s=z(this,r[n+o],t,o))===P&&(s=this._$AH[o]),a||=!w(s)||s!==this._$AH[o],s===F?e=F:e!==F&&(e+=(s??``)+i[o+1]),this._$AH[o]=s}a&&!r&&this.j(e)}j(e){e===F?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??``)}},rt=class extends V{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===F?void 0:e}},it=class extends V{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==F)}},at=class extends V{constructor(e,t,n,r,i){super(e,t,n,r,i),this.type=5}_$AI(e,t=this){if((e=z(this,e,t,0)??F)===P)return;let n=this._$AH,r=e===F&&n!==F||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==F&&(n===F||r);r&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH==`function`?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},ot=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){z(this,e)}};(0,v.litHtmlPolyfillSupport)?.(R,B),(v.litHtmlVersions??=[]).push(`3.3.3`);var st=(e,t,n)=>{let r=n?.renderBefore??t,i=r._$litPart$;if(i===void 0){let e=n?.renderBefore??null;r._$litPart$=i=new B(t.insertBefore(C(),e),e,void 0,n??{})}return i._$AI(e),i},H=globalThis,U=class extends _{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=st(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return P}};U._$litElement$=!0,U.finalized=!0,H.litElementHydrateSupport?.({LitElement:U}),(0,H.litElementPolyfillSupport)?.({LitElement:U}),(H.litElementVersions??=[]).push(`4.2.2`);var ct={"power-plug":`🔌`,"power-plug-off":`⊘`,battery:`🔋`,"transmission-tower":`⌁`,flash:`⚡️`,"solar-power":`☀️`,"generator-stationary":`⚙️`,"clock-outline":`🕒`,lock:`🔒`,"help-circle":`❓`,"alert-circle-outline":`⚠️`,"information-outline":`ℹ️`,pause:`⏸️`,play:`▶️`,"check-circle":`✔️`,"close-circle":`✖️`},lt=`•`;function W(e){return customElements.get(`ha-icon`)===void 0?N`<span class="ls-icon" aria-hidden="true">${ct[e.replace(/^mdi:/,``)]??lt}</span>`:N`<ha-icon class="ls-icon" icon=${e.trim()===``?`mdi:help-circle`:e} aria-hidden="true"></ha-icon>`}var G=o`
  :host {
    --ls-text: var(--primary-text-color, #212121);
    --ls-text-secondary: var(--secondary-text-color, #727272);
    --ls-divider: var(--divider-color, #e0e0e0);
    --ls-accent: var(--primary-color, #03a9f4);
    --ls-accent-text: var(--text-primary-color, #ffffff);
    --ls-surface: var(--card-background-color, #ffffff);
    --ls-warning: var(--warning-color, #ffa600);
    --ls-error: var(--error-color, #db4437);
    --ls-info: var(--info-color, #2196f3);
    --ls-success: var(--success-color, #43a047);
    --ls-radius: var(--ha-card-border-radius, 12px);
    --ls-gap: 12px;
    display: block;
    color: var(--ls-text);
  }

  .ls-container {
    container-type: inline-size;
    container-name: ls;
    padding-block: 16px;
    padding-inline: 16px;
  }
  .ls-plain-card {
    background: var(--ls-surface);
    border: 1px solid var(--ls-divider);
    border-radius: var(--ls-radius);
  }

  .ls-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ls-gap);
  }
  @container ls (max-width: 419.98px) {
    .ls-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .ls-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ls-gap);
    min-inline-size: 0;
    min-block-size: 48px;
    padding-block: 4px;
  }
  .ls-row > *,
  .ls-text {
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }
  .ls-grow {
    flex: 1 1 12ch;
  }
  .ls-secondary {
    color: var(--ls-text-secondary);
  }

  button,
  .ls-button {
    box-sizing: border-box;
    min-block-size: 48px;
    min-inline-size: 48px;
    padding-inline: 16px;
    padding-block: 8px;
    font: inherit;
    color: var(--ls-text);
    background: transparent;
    border: 1px solid var(--divider-color, #e0e0e0);
    border-radius: var(--ls-radius);
    cursor: pointer;
    overflow-wrap: anywhere;
  }
  button:focus-visible,
  .ls-button:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  button.ls-primary {
    background: var(--ls-accent);
    color: var(--ls-accent-text);
    border-color: var(--ls-accent);
    font-weight: 600;
  }
  button[aria-disabled="true"] {
    background: transparent;
    color: var(--ls-text);
    border: 2px dashed var(--ls-accent);
    cursor: default;
  }
  button[aria-pressed="true"],
  .ls-button[aria-pressed="true"] {
    background: transparent;
    color: var(--ls-text);
    border-color: var(--ls-accent);
    box-shadow: inset 0 0 0 2px var(--ls-accent);
    font-weight: 600;
  }
  button:disabled,
  .ls-button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .ls-icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    --mdc-icon-size: 24px;
  }

  .ls-state {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-inline-size: 0;
    overflow-wrap: anywhere;
    color: var(--ls-state-color, var(--ls-text));
    font-weight: 600;
  }
  ${a([[`on`,`var(--success-color, #43a047)`],[`shed`,`var(--warning-color, #ffa600)`],[`restoring`,`var(--info-color, #2196f3)`],[`override`,`var(--primary-color, #03a9f4)`],[`locked_out`,`var(--error-color, #db4437)`],[`unmanaged`,`var(--secondary-text-color, #727272)`],[`undetermined`,`var(--secondary-text-color, #727272)`],[`unavailable`,`var(--disabled-text-color, #bdbdbd)`]].map(([e,t])=>`.ls-state-${e} { --ls-state-color: ${t}; }`).join(`
`))}

  .ls-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ls-gap);
    min-inline-size: 0;
    padding-block: 8px;
    padding-inline: 12px;
    border: 1px solid var(--ls-warning);
    border-radius: var(--ls-radius);
    overflow-wrap: anywhere;
  }
  .ls-banner-error {
    border-color: var(--ls-error);
  }
`;function K(e,t,n){e.dispatchEvent(new CustomEvent(t,{detail:n,bubbles:!0,composed:!0}))}function q(e,t){customElements.get(e)||customElements.define(e,t)}q(`ls-banner`,class extends U{static{this.properties={kind:{type:String},text:{type:String},actionLabel:{type:String}}}static{this.styles=G}constructor(){super(),this.kind=`info`,this.text=``,this.actionLabel=``}render(){return this.text===``?F:N`<div class="ls-banner" role="status">
      ${W(this.kind===`warning`?`mdi:alert-circle-outline`:`mdi:information-outline`)}<span class="ls-grow">${this.text}</span>${this.actionLabel===``?F:N`<button type="button" @click=${()=>K(this,`ls-banner-action`,void 0)}>
              ${this.actionLabel}
            </button>`}
    </div>`}});var ut={idle:`mdi:generator-stationary`,start_requested:`mdi:clock-outline`,starting:`mdi:clock-outline`,running:`mdi:play`,cooldown:`mdi:pause`,failed:`mdi:close-circle`,unavailable:`mdi:alert-circle-outline`};q(`ls-generator-controls`,class extends U{static{this.properties={generator:{attribute:!1},t:{attribute:!1}}}static{this.styles=G}constructor(){super(),this.t=e=>e}request(e){this.generator!==void 0&&K(this,`ls-generator-request`,{deviceId:this.generator.deviceId,kind:e})}render(){let e=this.generator;if(e===void 0)return F;let t=this.t,n=`generator.state.${e.state}`,r=t(n)===n?e.state:t(n);return N`
      <div class="ls-row">
        <span class="ls-grow">${e.name}</span>
        <span class="ls-state"
          >${W(ut[e.state]??`mdi:help-circle`)}<span>${r}</span></span
        >
      </div>
      ${e.mayStart?N`<div class="ls-row">
              <button
                type="button"
                aria-label=${`${t(`generator.start`)}: ${e.name}`}
                @click=${()=>this.request(`start`)}
              >
                ${t(`generator.start`)}
              </button>
              <button
                type="button"
                aria-label=${`${t(`generator.stop`)}: ${e.name}`}
                @click=${()=>this.request(`stop`)}
              >
                ${t(`generator.stop`)}
              </button>
            </div>`:F}
    `}});var dt={numberingSystem:`latn`};function en(e){let t={numeric:`always`,style:`short`,...dt};try{return new Intl.RelativeTimeFormat(e,t)}catch{return new Intl.RelativeTimeFormat(`en`,t)}}function J(e,t){let n=Math.floor(e/60),r=e%60;return n===0?t(`duration.min`,{n:r}):r===0?t(`duration.hour`,{n}):t(`duration.hour_min`,{h:n,m:r})}function tn(e,t,n,r){if(e===void 0)return``;let i=Date.parse(e);if(Number.isNaN(i))return``;let a=(i-t.getTime())/1e3;return a>0?`${function(e){let t=e.formatToParts(1234567,`minute`),n=t.findIndex(e=>e.type===`integer`);return t.slice(0,Math.max(n,0)).map(e=>e.value).join(``)}(en(n))}${J(Math.ceil(a/60),r)}`:``}function nn(e,t){let n=new Date(e);if(Number.isNaN(n.getTime()))return``;let r={timeStyle:`short`,...dt};try{return new Intl.DateTimeFormat(t,r).format(n)}catch{return new Intl.DateTimeFormat(`en`,r).format(n)}}function Y(e,t){if(!e.startsWith(t))return;let n=e.slice(t.length),r=/^\d+$/.test(n)?Number(n):NaN;return r>0?r:void 0}function rn(e,t){if(e===`automatic`)return t(`override.automatic`);if(e===`keep_off`)return t(`override.keep_off`);let n=Y(e,`keep_on_`);return n===void 0?e:t(`override.keep_on`,{duration:J(n,t)})}function an(e,t){if(e===`automatic`)return t(`pause.resume`);let n=Y(e,`pause_`);return n===void 0?e:t(`pause.for`,{duration:J(n,t)})}var on={on:`mdi:power-plug`,shed:`mdi:power-plug-off`,restoring:`mdi:clock-outline`,override:`mdi:check-circle`,locked_out:`mdi:lock`,unmanaged:`mdi:information-outline`,undetermined:`mdi:help-circle`,unavailable:`mdi:alert-circle-outline`};q(`ls-load-row`,class extends U{static{this.properties={load:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=G}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`}buttons(e){let t=e.override;return!e.available||t===void 0||!t.available?[]:t.options.filter(t=>!(e.state===`locked_out`&&t.startsWith(`keep_on_`)))}turnOnOptions(e,t){return e.state===`shed`?t.filter(e=>Y(e,`keep_on_`)!==void 0).sort((e,t)=>(Y(e,`keep_on_`)??0)-(Y(t,`keep_on_`)??0)):[]}select(e,t){K(this,`ls-select-option`,{entityId:e.override?.entityId??``,option:t})}pressable(e,t){return N`<button
      type="button"
      aria-pressed=${e.override?.current===t?`true`:`false`}
      @click=${()=>this.select(e,t)}
    >
      ${rn(t,this.t)}
    </button>`}overrideUnavailable(e){return e.available&&e.override!==void 0&&!e.override.available}render(){let e=this.load;if(e===void 0)return F;let t=this.t,n=tn(e.etaIso,this.now,this.lang,t),r=this.buttons(e),i=this.turnOnOptions(e,r),a=i[0],o=r.filter(e=>!e.startsWith(`keep_on_`)||a===void 0),s=e.turnOnRequested||e.state===`restoring`;return N`
      <div class="ls-row">
        <span class="ls-grow"><strong>${e.name}</strong></span>
        <span class="ls-state ls-state-${e.state}"
          >${W(on[e.state]??`mdi:help-circle`)}<span>${t(`state.${e.state}`)}</span></span
        >
      </div>
      ${e.reasonText===``?F:N`<div class="ls-text ls-secondary">${e.reasonText}</div>`}
      ${n===``?F:N`<div class="ls-text ls-secondary">${t(`load.back`,{eta:n})}</div>`}
      ${i.length>0||e.turnOnRequested?N`<div class="ls-text ls-state" aria-live="polite">
              ${e.turnOnRequested?N`${W(`mdi:timer-sand`)}<span>${t(`load.requested`)}</span>`:F}
            </div>`:F}
      ${s?N`<div class="ls-text ls-secondary">${t(`load.may_shed_again`)}</div>`:F}
      ${e.overrideUntilIso===void 0?F:N`<div class="ls-text ls-secondary">
              ${t(`load.override_until`,{time:nn(e.overrideUntilIso,this.lang)})}
            </div>`}
      ${this.overrideUnavailable(e)?N`<div class="ls-text ls-secondary">${t(`load.override_unavailable`)}</div>`:F}
      ${a===void 0?F:N`<div class="ls-row">
              <button
                type="button"
                class="ls-primary"
                aria-label=${t(`load.turn_on_now_named`,{name:e.name,duration:J(Y(a,`keep_on_`)??0,t)})}
                aria-disabled=${e.turnOnRequested?`true`:F}
                @click=${()=>{e.turnOnRequested||this.select(e,a)}}
              >
                ${t(`load.turn_on_now`)} · ${J(Y(a,`keep_on_`)??0,t)}
              </button>
            </div>`}
      ${i.length<2?F:N`<div class="ls-row" role="group" aria-label=${`${e.name}: ${t(`load.keep_on_longer`)}`}>
              ${i.slice(1).map(t=>this.pressable(e,t))}
            </div>`}
      ${o.length===0?F:N`<div class="ls-row" role="group" aria-label=${`${e.name}: ${t(`load.override`)}`}>
              ${o.map(t=>this.pressable(e,t))}
            </div>`}
    `}}),q(`ls-pause-control`,class extends U{static{this.properties={pause:{attribute:!1},t:{attribute:!1}}}static{this.styles=G}constructor(){super(),this.t=e=>e}render(){let e=this.pause;if(e===void 0)return F;let t=this.t;if(!e.available||e.options.length===0)return N`<div class="ls-row ls-secondary">
        ${W(`mdi:alert-circle-outline`)}<span>${t(`pause.title`)}: ${t(`common.unavailable`)}</span>
      </div>`;let n=e.current!==`automatic`,r=[...e.options].sort((e,t)=>Number(t===`automatic`)-Number(e===`automatic`));return N`
      <div class="ls-row"><span class="ls-grow">${t(`pause.title`)}</span></div>
      ${n?N`<div class="ls-row ls-state ls-state-shed">${W(`mdi:pause`)}<span>${t(`pause.active`)}</span></div>`:F}
      <div class="ls-row" role="group" aria-label=${t(`pause.title`)}>
        ${r.map(n=>N`<button
              type="button"
              aria-pressed=${e.current===n?`true`:`false`}
              @click=${()=>K(this,`ls-select-option`,{entityId:e.entityId,option:n})}
            >
              ${an(n,t)}
            </button>`)}
      </div>
    `}});function sn(e,t){if(!Number.isFinite(e))return;let n=Math.round(e*60);return n>=1?t(`supply.runtime`,{hours:n>=60?t(`duration.hour`,{n:Math.round(e)}):t(`duration.min`,{n})}):t(`supply.runtime_none`)}q(`ls-supply-header`,class extends U{static{this.properties={site:{attribute:!1},t:{attribute:!1}}}static{this.styles=G}constructor(){super(),this.t=e=>e}render(){let e=this.site;if(e===void 0)return F;let t=this.t,n=e.supplyText!==``,r=n?`mdi:flash`:`mdi:alert-circle-outline`,i=e.batteryRuntimeH===void 0?void 0:sn(e.batteryRuntimeH,t);return N`
      <div class="ls-row">
        <span class="ls-state"
          >${W(r)}<span
            >${t(`supply.title`)}: ${n?e.supplyText:t(`common.unavailable`)}</span
          ></span
        >
        ${i===void 0?F:N`<span class="ls-secondary">${W(`mdi:battery`)}${i}</span>`}
      </div>
      ${e.monitorOnly?N`<div class="ls-banner" role="status">
              ${W(`mdi:information-outline`)}<span class="ls-grow">${t(`supply.monitor_only`)}</span>
            </div>`:F}
    `}});var cn={en:{"common.not_set_up":`Load Shedder is not set up`,"common.site_missing":`The selected site was not found`,"common.several_sites":`Several sites found. Showing the first; choose one in the card settings.`,"common.showing_site":`Showing {name}.`,"common.unavailable":`Unavailable`,"common.error":`The action failed: {message}`,"common.error_generic":`The action failed`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Supply`,"supply.runtime":`about {hours} left`,"supply.runtime_none":`less than a minute left`,"supply.monitor_only":`Monitor only: nothing is switched`,"state.on":`On`,"state.shed":`Shed`,"state.restoring":`Restoring`,"state.override":`Override`,"state.locked_out":`Locked out`,"state.unmanaged":`Unmanaged`,"state.undetermined":`Undetermined`,"state.unavailable":`Unavailable`,"load.back":`Back {eta}`,"load.override_until":`Override until {time}`,"load.override":`Override`,"load.turn_on_now":`Turn on now`,"load.turn_on_now_named":`Turn on now · {duration}, {name}`,"load.keep_on_longer":`Or keep on longer`,"load.requested":`Requested…`,"load.may_shed_again":`May be switched off again if the supply is overloaded.`,"load.override_unavailable":`Override unavailable`,"override.automatic":`Automatic`,"override.keep_on":`Keep on {duration}`,"override.keep_off":`Keep off`,"pause.title":`Pause shedding`,"pause.for":`Pause {duration}`,"pause.resume":`Resume`,"pause.active":`Shedding is paused`,"generator.title":`Generator`,"generator.start":`Start generator`,"generator.stop":`Stop generator`,"generator.state.idle":`Idle`,"generator.state.start_requested":`Start requested`,"generator.state.starting":`Starting`,"generator.state.running":`Running`,"generator.state.cooldown":`Cooling down`,"generator.state.failed":`Failed`,"generator.state.unavailable":`Unavailable`,"tier.heading":`Tier: {name}`,"tier.none":`No tier`,"loads.title":`Loads`,"loads.empty":`No loads to show`,"recent.title":`Recent actions`,"recent.empty":`No recent actions`,"recent.unavailable":`Recent actions are not available yet`,"banner.connection_lost":`Connection lost`,"banner.reload_needed":`The integration was updated. Reload this page.`,"banner.reload":`Reload`,"panel.site":`Site`,"panel.admin":`Admin`,"panel.menu":`Menu`,"panel.connecting":`Connecting to live updates…`,"card.site":`Site`,"card.title":`Title`,"card.show_generators":`Show generators`,"card.show_pause":`Show pause control`,"admin.tab.overview":`Overview`,"admin.tab.trace":`Trace`,"admin.site":`Site`,"admin.sites_empty":`No sites are set up`,"admin.not_admin":`This panel is for administrators only`,"admin.title":`Load Shedder administration`,"admin.check.supply":`Supply`,"admin.check.tier":`Tier`,"admin.check.guard":`Overload guard`,"admin.check.restore":`Restore`,"admin.check.lockout":`Lockout`,"admin.check.override":`Override`,"admin.check.release":`Release`,"admin.check.monitor_only":`Monitor only`,"admin.result.ok":`OK`,"admin.result.blocks":`Blocks`,"admin.result.info":`Note`,"admin.why.title":`Why now`,"admin.why.eta":`Expected {time}`,"admin.source.title":`Sources`,"admin.source.available":`Available`,"admin.source.connected":`Connected`,"admin.source.starting":`Starting`,"admin.source.flow":`Flow`,"admin.source.headroom":`Headroom`,"admin.source.update_interval":`Update interval`,"admin.source.yes":`Yes`,"admin.source.no":`No`,"admin.source.unknown":`Unknown`,"admin.action.release_all":`Release all`,"admin.action.cancel_release":`Cancel release`,"admin.action.monitor_only_on":`Monitor only on`,"admin.action.monitor_only_off":`Monitor only off`,"admin.action.clear_lockout":`Clear lockout`,"admin.action.clear_failed_start":`Clear failed start`,"admin.action.export":`Export`,"admin.action.confirm":`Confirm`,"admin.action.cancel":`Cancel`,"admin.confirm.release_all":`Release all shed loads? They are restored one after another, and the supply may become overloaded.`,"admin.confirm.monitor_only_on":`Turn monitor only on? Nothing is switched until you turn it off.`,"admin.confirm.monitor_only_off":`Turn monitor only off? Loads are switched again.`,"admin.banner.removed":`This site was removed. Choose another site.`,"admin.banner.site_not_loaded":`The requested site is not loaded. Showing the first site instead.`,"admin.banner.render_error":`This view could not be drawn. Use the load_shedder.* actions in Developer tools instead.`,"admin.empty.loads":`No loads`,"admin.empty.sources":`No sources`,"admin.empty.tiers":`No tiers`,"admin.empty.checks":`No checks`,"admin.empty.trace":`No decisions recorded yet`,"admin.trace.title":`Decision trace`,"admin.trace.filter":`Filter`,"admin.trace.filter.all":`All`,"admin.trace.filter.applied":`Applied`,"admin.trace.filter.would":`Would apply`,"admin.trace.filter.refused":`Refused`,"admin.trace.filter.failed":`Failed`,"admin.export.title":`Export configuration`,"admin.export.failed":`The export failed: {message}`,"admin.supply.candidates":`Candidates: {names}`,"admin.supply.evidence":`Evidence: {text}`,"admin.source.interval_value":`{n} s`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.cap":`Active limit: {value} W`,"admin.source.over_target":`Over target`,"admin.source.over_cap":`Over active limit`,"admin.battery.line":`Battery {soc} %`,"admin.battery.runtime":`Battery runtime {hours} h`,"admin.tier.allowed":`Allowed`,"admin.tier.shed":`Shed`,"admin.tier.level":`Level {level}`,"admin.load.tier_missing":`Tier missing`,"admin.load.why_toggle":`Why now: {name}`,"admin.trace.filter_target":`Target`,"admin.trace.filter_outcome":`Outcome`,"admin.trace.target_removed":`Removed target`,"admin.trace.show_forget":`Show internal entries`,"admin.trace.action.shed":`Shed`,"admin.trace.action.restore":`Restore`,"admin.trace.action.gen_start":`Start generator`,"admin.trace.action.gen_stop":`Stop generator`,"admin.trace.action.forget":`Forget`,"admin.source.binding_w":`Limited by power`,"admin.source.binding_a":`Limited by current`,"admin.status.overload":`Overload`,"admin.status.no_overload":`No overload`,"admin.status.shed_level":`Shed level {level}`,"admin.status.paused_until":`Paused until {time}`,"admin.status.release_active":`Release in progress`,"admin.banner.monitor_only":`Monitor only is on. Nothing is switched.`,"admin.release.none_shed":`No load is shed`,"admin.toolbar.monitor_only":`Monitor only`,"admin.toolbar.on":`On`,"admin.toolbar.off":`Off`,"admin.confirm.title":`Please confirm`,"admin.sites_loading":`Loading sites…`,"admin.field.default":`(default)`,"admin.field.not_a_number":`Enter a number.`,"admin.field.remove_value":`Remove {value}`,"admin.field.add_value":`Add`,"admin.field.none":`Not set`,"admin.field.on":`On`,"admin.field.off":`Off`,"admin.picker.search":`Search by name or entity ID`,"admin.picker.no_match":`No matching entity.`,"admin.picker.narrow":`Type to narrow the list`,"admin.picker.used_by":`Used by {name}`,"admin.picker.missing":`Missing`,"admin.picker.remove":`Remove {name}`,"admin.live.unavailable":`Unavailable`,"admin.error.action_required":`Choose what to do when this load is shed.`,"admin.error.allowed_sources_required":`Choose at least one source.`,"admin.error.band_hysteresis":`Restore above must be higher than shed below.`,"admin.error.band_incomplete":`Enter both values or neither.`,"admin.error.battery_exists":`The site already has a battery.`,"admin.error.battery_level_required":`Choose either a state-of-charge sensor or a voltage sensor.`,"admin.error.cap_required":`Enter a maximum current or a maximum power.`,"admin.error.entity_in_use":`Another load already manages this entity.`,"admin.error.evidence_required":`Choose at least one sensor that shows whether power is there: a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.hold_needs_switch":`Hold mode needs a switch or toggle helper output. Choose one, or switch to pulse.`,"admin.error.house_load_entity_required":`Choose the house load sensor.`,"admin.error.invalid_duration":`Enter whole minutes greater than 0.`,"admin.error.invalid_format":`This value is not valid.`,"admin.error.invalid_position_map":`Map each state to one of the members.`,"admin.error.invalid_state_map":`Use only connected, running, starting or off as values, in a list of state: value pairs.`,"admin.error.level_in_use":`Another tier already has this level.`,"admin.error.member_in_other_group":`A source can be in only one group.`,"admin.error.members_required":`Choose at least two sources.`,"admin.error.min_v_above_nominal":`The lowest voltage must not be above the nominal voltage.`,"admin.error.name_required":`Enter a name.`,"admin.error.out_of_range":`Outside the allowed range.`,"admin.error.preferred_required":`Choose the preferred source from the members.`,"admin.error.preset_needs_percent":`Presets are in percent. Enter the voltages yourself for a battery measured in volts.`,"admin.error.rated_required":`Enter the rated power, above 0 W.`,"admin.error.role_taken":`This sensor does the same job as another chosen sensor. Choose one sensor for each job.`,"admin.error.sensor_unusable":`This sensor cannot be used here. Choose a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.threshold_required":`A voltage sensor needs a threshold.`,"admin.error.tier_missing":`This tier no longer exists.`,"admin.error.tolerant_incomplete":`A tolerant cap needs both the allowed overload and how long it is allowed.`,"admin.error.value_required":`Choose a value.`,"admin.error.unknown":`Problem: {code}`,"admin.settings.advanced":`Advanced`},ar:{"common.not_set_up":`Load Shedder غير مُعدّ`,"common.site_missing":`لم يُعثر على الموقع المحدد`,"common.several_sites":`يوجد أكثر من موقع. يُعرض الأول؛ اختر موقعًا من إعدادات البطاقة.`,"common.showing_site":`المعروض: {name}.`,"common.unavailable":`غير متاح`,"common.error":`فشل الإجراء: {message}`,"common.error_generic":`فشل الإجراء`,"duration.min":`{n} د`,"duration.hour":`{n} س`,"duration.hour_min":`{h} س {m} د`,"supply.title":`التغذية`,"supply.runtime":`يتبقى نحو {hours}`,"supply.runtime_none":`يتبقى أقل من دقيقة`,"supply.monitor_only":`المراقبة فقط: لا يتم فصل أي حمل`,"state.on":`يعمل`,"state.shed":`مفصول`,"state.restoring":`تتم إعادة الوصل`,"state.override":`تجاوز`,"state.locked_out":`مقفل`,"state.unmanaged":`غير مُدار`,"state.undetermined":`غير محدد`,"state.unavailable":`غير متاح`,"load.back":`يعود {eta}`,"load.override_until":`التجاوز حتى {time}`,"load.override":`تجاوز`,"load.turn_on_now":`تشغيل الآن`,"load.turn_on_now_named":`تشغيل الآن · {duration}، {name}`,"load.keep_on_longer":`أو إبقاؤه مشغّلًا لمدة أطول`,"load.requested":`تم الطلب…`,"load.may_shed_again":`قد يُفصل مجددًا عند زيادة الحمل على مصدر التغذية.`,"load.override_unavailable":`التجاوز غير متاح`,"override.automatic":`تلقائي`,"override.keep_on":`إبقاؤه مشغّلًا {duration}`,"override.keep_off":`إبقاؤه متوقفًا`,"pause.title":`إيقاف الفصل مؤقتًا`,"pause.for":`إيقاف مؤقت {duration}`,"pause.resume":`استئناف الفصل`,"pause.active":`الفصل متوقف مؤقتًا`,"generator.title":`المولّد`,"generator.start":`تشغيل المولّد`,"generator.stop":`إيقاف المولّد`,"generator.state.idle":`خامل`,"generator.state.start_requested":`طُلب التشغيل`,"generator.state.starting":`جارٍ بدء التشغيل`,"generator.state.running":`قيد التشغيل`,"generator.state.cooldown":`قيد التبريد`,"generator.state.failed":`فشل`,"generator.state.unavailable":`غير متاح`,"tier.heading":`مستوى الأولوية: {name}`,"tier.none":`بلا مستوى`,"loads.title":`الأحمال`,"loads.empty":`لا توجد أحمال للعرض`,"recent.title":`الإجراءات الأخيرة`,"recent.empty":`لا توجد إجراءات حديثة`,"recent.unavailable":`الإجراءات الأخيرة غير متاحة بعد`,"banner.connection_lost":`انقطع الاتصال`,"banner.reload_needed":`تم تحديث التكامل. أعد تحميل هذه الصفحة.`,"banner.reload":`إعادة التحميل`,"panel.site":`الموقع`,"panel.admin":`لوحة الإدارة`,"panel.menu":`القائمة`,"panel.connecting":`جارٍ الاتصال بالتحديثات الحية…`,"card.site":`الموقع`,"card.title":`العنوان`,"card.show_generators":`إظهار المولّدات`,"card.show_pause":`إظهار التحكم بالإيقاف المؤقت`,"admin.tab.overview":`نظرة عامة`,"admin.tab.trace":`سجل القرارات`,"admin.site":`الموقع`,"admin.sites_empty":`لا توجد مواقع مُعدّة`,"admin.not_admin":`هذه اللوحة للمشرفين فقط`,"admin.title":`إدارة Load Shedder`,"admin.check.supply":`التغذية`,"admin.check.tier":`مستوى الأولوية`,"admin.check.guard":`حماية الحمل الزائد`,"admin.check.restore":`إعادة الوصل`,"admin.check.lockout":`القفل`,"admin.check.override":`التجاوز`,"admin.check.release":`رفع الفصل`,"admin.check.monitor_only":`المراقبة فقط`,"admin.result.ok":`سليم`,"admin.result.blocks":`يمنع`,"admin.result.info":`ملاحظة`,"admin.why.title":`لماذا الآن`,"admin.why.eta":`متوقع {time}`,"admin.source.title":`المصادر`,"admin.source.available":`متاح`,"admin.source.connected":`متصل`,"admin.source.starting":`جارٍ بدء التشغيل`,"admin.source.flow":`التدفق`,"admin.source.headroom":`القدرة المتاحة`,"admin.source.update_interval":`الفاصل بين التحديثات`,"admin.source.yes":`نعم`,"admin.source.no":`لا`,"admin.source.unknown":`غير معروف`,"admin.action.release_all":`رفع الفصل عن الكل`,"admin.action.cancel_release":`إلغاء رفع الفصل`,"admin.action.monitor_only_on":`تشغيل وضع المراقبة فقط`,"admin.action.monitor_only_off":`إيقاف وضع المراقبة فقط`,"admin.action.clear_lockout":`مسح القفل`,"admin.action.clear_failed_start":`مسح فشل التشغيل`,"admin.action.export":`تصدير`,"admin.action.confirm":`تأكيد`,"admin.action.cancel":`إلغاء`,"admin.confirm.release_all":`رفع الفصل عن كل الأحمال المفصولة؟ تتم إعادة وصلها تباعًا، وقد يحدث حمل زائد على التغذية.`,"admin.confirm.monitor_only_on":`تشغيل وضع المراقبة فقط؟ لن يُفصل أي حمل أو يُوصل حتى تُوقفه.`,"admin.confirm.monitor_only_off":`إيقاف وضع المراقبة فقط؟ ستُفصل الأحمال وتُوصل من جديد.`,"admin.banner.removed":`أُزيل هذا الموقع. اختر موقعًا آخر.`,"admin.banner.site_not_loaded":`الموقع المطلوب غير محمّل. يُعرض الموقع الأول بدلًا منه.`,"admin.banner.render_error":`تعذّر عرض هذه الواجهة. استخدم إجراءات load_shedder.* في أدوات المطور بدلًا منها.`,"admin.empty.loads":`لا توجد أحمال`,"admin.empty.sources":`لا توجد مصادر`,"admin.empty.tiers":`لا توجد مستويات أولوية`,"admin.empty.checks":`لا توجد فحوصات`,"admin.empty.trace":`لم تُسجَّل قرارات بعد`,"admin.trace.title":`سجل القرارات`,"admin.trace.filter":`تصفية`,"admin.trace.filter.all":`الكل`,"admin.trace.filter.applied":`منفَّذ`,"admin.trace.filter.would":`كان سيُنفَّذ`,"admin.trace.filter.refused":`مرفوض`,"admin.trace.filter.failed":`فشل`,"admin.export.title":`تصدير الإعدادات`,"admin.export.failed":`فشل التصدير: {message}`,"admin.supply.candidates":`المصادر المرشحة: {names}`,"admin.supply.evidence":`الدلائل: {text}`,"admin.source.interval_value":`{n} ث`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.cap":`الحد الفعّال: {value} W`,"admin.source.over_target":`فوق الهدف`,"admin.source.over_cap":`فوق الحد الفعّال`,"admin.battery.line":`البطارية {soc} %`,"admin.battery.runtime":`مدة عمل البطارية {hours} س`,"admin.tier.allowed":`مسموح`,"admin.tier.shed":`مفصول`,"admin.tier.level":`الرتبة {level}`,"admin.load.tier_missing":`مستوى الأولوية مفقود`,"admin.load.why_toggle":`لماذا الآن: {name}`,"admin.trace.filter_target":`الهدف`,"admin.trace.filter_outcome":`النتيجة`,"admin.trace.target_removed":`هدف محذوف`,"admin.trace.show_forget":`عرض الإدخالات الداخلية`,"admin.trace.action.shed":`فصل`,"admin.trace.action.restore":`إعادة الوصل`,"admin.trace.action.gen_start":`تشغيل المولّد`,"admin.trace.action.gen_stop":`إيقاف المولّد`,"admin.trace.action.forget":`نسيان`,"admin.source.binding_w":`مقيَّد بالقدرة`,"admin.source.binding_a":`مقيَّد بالتيار`,"admin.status.overload":`حمل زائد`,"admin.status.no_overload":`لا يوجد حمل زائد`,"admin.status.shed_level":`مستوى الفصل {level}`,"admin.status.paused_until":`متوقف مؤقتًا حتى {time}`,"admin.status.release_active":`رفع الفصل جارٍ`,"admin.banner.monitor_only":`وضع المراقبة فقط مفعّل. لن يُفصل أي حمل أو يُوصل.`,"admin.release.none_shed":`لا يوجد حمل مفصول`,"admin.toolbar.monitor_only":`المراقبة فقط`,"admin.toolbar.on":`مفعّل`,"admin.toolbar.off":`معطّل`,"admin.confirm.title":`تأكيد`,"admin.sites_loading":`جارٍ تحميل المواقع…`,"admin.field.default":`(افتراضي)`,"admin.field.not_a_number":`أدخل رقمًا.`,"admin.field.remove_value":`إزالة {value}`,"admin.field.add_value":`إضافة`,"admin.field.none":`غير محدد`,"admin.field.on":`مفعّل`,"admin.field.off":`معطّل`,"admin.picker.search":`ابحث بالاسم أو معرّف الكيان`,"admin.picker.no_match":`لا يوجد كيان مطابق.`,"admin.picker.narrow":`اكتب لتضييق القائمة`,"admin.picker.used_by":`مستخدم في {name}`,"admin.picker.missing":`مفقود`,"admin.picker.remove":`إزالة {name}`,"admin.live.unavailable":`غير متاح`,"admin.error.action_required":`اختر ما يُفعل عند فصل هذا الحمل.`,"admin.error.allowed_sources_required":`اختر مصدرًا واحدًا على الأقل.`,"admin.error.band_hysteresis":`يجب أن تكون قيمة "إعادة الوصل فوق" أعلى من قيمة "الفصل تحت".`,"admin.error.band_incomplete":`أدخل القيمتين معًا أو اتركهما فارغتين.`,"admin.error.battery_exists":`للموقع بطارية بالفعل.`,"admin.error.battery_level_required":`اختر مستشعر حالة الشحن أو مستشعر الجهد.`,"admin.error.cap_required":`أدخل أقصى تيار أو أقصى قدرة.`,"admin.error.entity_in_use":`حمل آخر يدير هذا الكيان بالفعل.`,"admin.error.evidence_required":`اختر مستشعرًا واحدًا على الأقل يدل على وجود الكهرباء: مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.hold_needs_switch":`الوضع المستمر يحتاج إلى مخرج من نوع مفتاح أو مدخل بوليني. اختر واحدًا منهما أو انتقل إلى وضع النبضة.`,"admin.error.house_load_entity_required":`اختر مستشعر حمل المنزل.`,"admin.error.invalid_duration":`أدخل عدد دقائق صحيحًا أكبر من 0.`,"admin.error.invalid_format":`هذه القيمة غير صالحة.`,"admin.error.invalid_position_map":`اربط كل حالة بأحد الأعضاء.`,"admin.error.invalid_state_map":`استخدم القيم connected أو running أو starting أو off فقط، في قائمة أزواج بالشكل حالة: قيمة.`,"admin.error.level_in_use":`لمستوى أولوية آخر هذه الرتبة بالفعل.`,"admin.error.member_in_other_group":`يمكن أن يكون المصدر في مجموعة واحدة فقط.`,"admin.error.members_required":`اختر مصدرين على الأقل.`,"admin.error.min_v_above_nominal":`يجب ألا يزيد أدنى جهد على الجهد الاسمي.`,"admin.error.name_required":`أدخل اسمًا.`,"admin.error.out_of_range":`خارج النطاق المسموح.`,"admin.error.preferred_required":`اختر المصدر المفضّل من بين الأعضاء.`,"admin.error.preset_needs_percent":`قيم الضبط المسبق بالنسبة المئوية. أدخل قيم الجهد بنفسك إذا كانت البطارية تُقاس بالفولت.`,"admin.error.rated_required":`أدخل القدرة المقنّنة، أعلى من 0 W.`,"admin.error.role_taken":`هذا المستشعر يؤدي الوظيفة نفسها التي يؤديها مستشعر آخر مختار. اختر مستشعرًا واحدًا لكل وظيفة.`,"admin.error.sensor_unusable":`لا يمكن استخدام هذا المستشعر هنا. اختر مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.threshold_required":`مستشعر الجهد يحتاج إلى عتبة.`,"admin.error.tier_missing":`مستوى الأولوية هذا لم يعد موجودًا.`,"admin.error.tolerant_incomplete":`الحد المتسامح يحتاج إلى الحمل الزائد المسموح ومدة السماح به معًا.`,"admin.error.value_required":`اختر قيمة.`,"admin.error.unknown":`مشكلة: {code}`,"admin.settings.advanced":`متقدم`},fr:{"common.not_set_up":`Load Shedder n'est pas configuré`,"common.site_missing":`Le site choisi est introuvable`,"common.several_sites":`Plusieurs sites trouvés. Le premier est affiché ; choisissez-en un dans les réglages de la carte.`,"common.showing_site":`Affichage : {name}.`,"common.unavailable":`Indisponible`,"common.error":`L'action a échoué : {message}`,"common.error_generic":`L'action a échoué`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Alimentation`,"supply.runtime":`il reste environ {hours}`,"supply.runtime_none":`il reste moins d'une minute`,"supply.monitor_only":`Observation seule : aucune charge n'est délestée`,"state.on":`Allumée`,"state.shed":`Délestée`,"state.restoring":`Rétablissement`,"state.override":`Forçage`,"state.locked_out":`Verrouillée`,"state.unmanaged":`Non gérée`,"state.undetermined":`Indéterminée`,"state.unavailable":`Indisponible`,"load.back":`Retour {eta}`,"load.override_until":`Forçage jusqu'à {time}`,"load.override":`Forçage`,"load.turn_on_now":`Allumer maintenant`,"load.turn_on_now_named":`Allumer maintenant · {duration}, {name}`,"load.keep_on_longer":`Ou la maintenir allumée plus longtemps`,"load.requested":`Demandé…`,"load.may_shed_again":`Peut être délestée de nouveau si l'alimentation est en surcharge.`,"load.override_unavailable":`Forçage indisponible`,"override.automatic":`Automatique`,"override.keep_on":`Garder allumée {duration}`,"override.keep_off":`Garder éteinte`,"pause.title":`Mettre le délestage en pause`,"pause.for":`Pause de {duration}`,"pause.resume":`Reprendre`,"pause.active":`Le délestage est en pause`,"generator.title":`Groupe électrogène`,"generator.start":`Démarrer le groupe électrogène`,"generator.stop":`Arrêter le groupe électrogène`,"generator.state.idle":`À l'arrêt`,"generator.state.start_requested":`Démarrage demandé`,"generator.state.starting":`Démarrage`,"generator.state.running":`En marche`,"generator.state.cooldown":`Refroidissement`,"generator.state.failed":`En échec`,"generator.state.unavailable":`Indisponible`,"tier.heading":`Palier : {name}`,"tier.none":`Sans palier`,"loads.title":`Charges`,"loads.empty":`Aucune charge à afficher`,"recent.title":`Actions récentes`,"recent.empty":`Aucune action récente`,"recent.unavailable":`Les actions récentes ne sont pas encore disponibles`,"banner.connection_lost":`Connexion perdue`,"banner.reload_needed":`L'intégration a été mise à jour. Rechargez cette page.`,"banner.reload":`Recharger`,"panel.site":`Site`,"panel.admin":`Administration`,"panel.menu":`Menu`,"panel.connecting":`Connexion aux mises à jour en direct…`,"card.site":`Site`,"card.title":`Titre`,"card.show_generators":`Afficher les groupes électrogènes`,"card.show_pause":`Afficher la commande de pause`,"admin.tab.overview":`Vue d'ensemble`,"admin.tab.trace":`Trace`,"admin.site":`Site`,"admin.sites_empty":`Aucun site configuré`,"admin.not_admin":`Ce panneau est réservé aux administrateurs`,"admin.title":`Administration de Load Shedder`,"admin.check.supply":`Alimentation`,"admin.check.tier":`Palier de priorité`,"admin.check.guard":`Protection contre la surcharge`,"admin.check.restore":`Rétablissement`,"admin.check.lockout":`Verrouillage`,"admin.check.override":`Forçage`,"admin.check.release":`Levée du délestage`,"admin.check.monitor_only":`Observation seule`,"admin.result.ok":`OK`,"admin.result.blocks":`Bloque`,"admin.result.info":`Remarque`,"admin.why.title":`Pourquoi maintenant`,"admin.why.eta":`Prévu {time}`,"admin.source.title":`Sources`,"admin.source.available":`Disponible`,"admin.source.connected":`Connecté`,"admin.source.starting":`Démarrage`,"admin.source.flow":`Flux`,"admin.source.headroom":`Puissance disponible`,"admin.source.update_interval":`Intervalle de mise à jour`,"admin.source.yes":`Oui`,"admin.source.no":`Non`,"admin.source.unknown":`Inconnu`,"admin.action.release_all":`Rétablir tout`,"admin.action.cancel_release":`Annuler le rétablissement`,"admin.action.monitor_only_on":`Activer l'observation seule`,"admin.action.monitor_only_off":`Désactiver l'observation seule`,"admin.action.clear_lockout":`Lever le verrouillage`,"admin.action.clear_failed_start":`Effacer l'échec de démarrage`,"admin.action.export":`Exporter`,"admin.action.confirm":`Confirmer`,"admin.action.cancel":`Annuler`,"admin.confirm.release_all":`Rétablir toutes les charges délestées ? Elles sont rétablies l'une après l'autre et l'alimentation peut être en surcharge.`,"admin.confirm.monitor_only_on":`Activer l'observation seule ? Rien n'est commuté tant que vous ne la désactivez pas.`,"admin.confirm.monitor_only_off":`Désactiver l'observation seule ? Les charges sont de nouveau commutées.`,"admin.banner.removed":`Ce site a été supprimé. Choisissez un autre site.`,"admin.banner.site_not_loaded":`Le site demandé n'est pas chargé. Le premier site est affiché à la place.`,"admin.banner.render_error":`Cette vue n'a pas pu être affichée. Utilisez plutôt les actions load_shedder.* des outils de développement.`,"admin.empty.loads":`Aucune charge`,"admin.empty.sources":`Aucune source`,"admin.empty.tiers":`Aucun palier`,"admin.empty.checks":`Aucune vérification`,"admin.empty.trace":`Aucune décision enregistrée`,"admin.trace.title":`Trace des décisions`,"admin.trace.filter":`Filtre`,"admin.trace.filter.all":`Tout`,"admin.trace.filter.applied":`Appliqué`,"admin.trace.filter.would":`Aurait été appliqué`,"admin.trace.filter.refused":`Refusé`,"admin.trace.filter.failed":`En échec`,"admin.export.title":`Exporter la configuration`,"admin.export.failed":`L'export a échoué : {message}`,"admin.supply.candidates":`Candidats : {names}`,"admin.supply.evidence":`Indices : {text}`,"admin.source.interval_value":`{n} s`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.cap":`Limite active : {value} W`,"admin.source.over_target":`Au-dessus de la cible`,"admin.source.over_cap":`Au-dessus de la limite active`,"admin.battery.line":`Batterie {soc} %`,"admin.battery.runtime":`Autonomie de la batterie {hours} h`,"admin.tier.allowed":`Autorisé`,"admin.tier.shed":`Délesté`,"admin.tier.level":`Niveau {level}`,"admin.load.tier_missing":`Palier introuvable`,"admin.load.why_toggle":`Pourquoi maintenant : {name}`,"admin.trace.filter_target":`Cible`,"admin.trace.filter_outcome":`Résultat`,"admin.trace.target_removed":`Cible supprimée`,"admin.trace.show_forget":`Afficher les entrées internes`,"admin.trace.action.shed":`Délestage`,"admin.trace.action.restore":`Rétablissement`,"admin.trace.action.gen_start":`Démarrage du groupe électrogène`,"admin.trace.action.gen_stop":`Arrêt du groupe électrogène`,"admin.trace.action.forget":`Oubli`,"admin.source.binding_w":`Limité par la puissance`,"admin.source.binding_a":`Limité par le courant`,"admin.status.overload":`Surcharge`,"admin.status.no_overload":`Pas de surcharge`,"admin.status.shed_level":`Niveau de délestage {level}`,"admin.status.paused_until":`En pause jusqu'à {time}`,"admin.status.release_active":`Rétablissement en cours`,"admin.banner.monitor_only":`L'observation seule est activée. Rien n'est commuté.`,"admin.release.none_shed":`Aucune charge délestée`,"admin.toolbar.monitor_only":`Observation seule`,"admin.toolbar.on":`Activée`,"admin.toolbar.off":`Désactivée`,"admin.confirm.title":`Confirmation`,"admin.sites_loading":`Chargement des sites…`,"admin.field.default":`(par défaut)`,"admin.field.not_a_number":`Saisissez un nombre.`,"admin.field.remove_value":`Retirer {value}`,"admin.field.add_value":`Ajouter`,"admin.field.none":`Non défini`,"admin.field.on":`Activé`,"admin.field.off":`Désactivé`,"admin.picker.search":`Rechercher par nom ou identifiant d'entité`,"admin.picker.no_match":`Aucune entité correspondante.`,"admin.picker.narrow":`Saisissez pour affiner la liste`,"admin.picker.used_by":`Utilisé par {name}`,"admin.picker.missing":`Introuvable`,"admin.picker.remove":`Retirer {name}`,"admin.live.unavailable":`Indisponible`,"admin.error.action_required":`Choisissez ce qu'il faut faire lors du délestage de cette charge.`,"admin.error.allowed_sources_required":`Choisissez au moins une source.`,"admin.error.band_hysteresis":`«\xA0Rétablir au-dessus de\xA0» doit être supérieur à «\xA0Délester sous\xA0».`,"admin.error.band_incomplete":`Saisissez les deux valeurs ou aucune.`,"admin.error.battery_exists":`Le site a déjà une batterie.`,"admin.error.battery_level_required":`Choisissez un capteur d'état de charge ou un capteur de tension.`,"admin.error.cap_required":`Saisissez un courant maximal ou une puissance maximale.`,"admin.error.entity_in_use":`Une autre charge gère déjà cette entité.`,"admin.error.evidence_required":`Choisissez au moins un capteur qui indique si l'alimentation est présente\xA0: capteur de puissance, de courant ou de tension, capteur marche/arrêt ou capteur de statut.`,"admin.error.hold_needs_switch":`Le mode «\xA0Maintien\xA0» nécessite une sortie de type interrupteur ou entrée logique. Choisissez-en une, ou passez en mode «\xA0Impulsion\xA0».`,"admin.error.house_load_entity_required":`Choisissez le capteur de consommation de la maison.`,"admin.error.invalid_duration":`Saisissez un nombre entier de minutes supérieur à 0.`,"admin.error.invalid_format":`Cette valeur n'est pas valide.`,"admin.error.invalid_position_map":`Associez chaque état à l'un des membres.`,"admin.error.invalid_state_map":`Utilisez uniquement connected, running, starting ou off comme valeurs, dans une liste de paires état\xA0: valeur.`,"admin.error.level_in_use":`Un autre palier a déjà ce niveau.`,"admin.error.member_in_other_group":`Une source ne peut être que dans un seul groupe.`,"admin.error.members_required":`Choisissez au moins deux sources.`,"admin.error.min_v_above_nominal":`La tension minimale ne doit pas dépasser la tension nominale.`,"admin.error.name_required":`Saisissez un nom.`,"admin.error.out_of_range":`En dehors de la plage autorisée.`,"admin.error.preferred_required":`Choisissez la source préférée parmi les membres.`,"admin.error.preset_needs_percent":`Les préréglages sont en pourcentage. Saisissez vous-même les tensions pour une batterie mesurée en volts.`,"admin.error.rated_required":`Saisissez la puissance nominale, supérieure à 0\xA0W.`,"admin.error.role_taken":`Ce capteur a le même rôle qu'un autre capteur choisi. Choisissez un seul capteur par rôle.`,"admin.error.sensor_unusable":`Ce capteur ne peut pas être utilisé ici. Choisissez un capteur de puissance, de courant ou de tension, un capteur marche/arrêt ou un capteur de statut.`,"admin.error.threshold_required":`Un capteur de tension nécessite un seuil.`,"admin.error.tier_missing":`Ce palier n'existe plus.`,"admin.error.tolerant_incomplete":`Une limite tolérante nécessite la surcharge admise et la durée pendant laquelle elle est admise.`,"admin.error.value_required":`Choisissez une valeur.`,"admin.error.unknown":`Problème : {code}`,"admin.settings.advanced":`Avancé`}},ln=new Set([`ar`]);function un(e,t){let n=e.toLowerCase().split(/[-_]/)[0]??``,r=n===`ar`||n===`fr`?n:`en`,i=t[r]??{},a=t.en??{};return{t:(e,t)=>{let n=i[e]??a[e]??e;return t===void 0?n:n.replace(/\{(\w+)\}/g,(e,n)=>n in t?String(t[n]):e)},dir:ln.has(r)?`rtl`:`ltr`,lang:r}}function dn(e){return un(e,cn)}var er=`load_shedder`,tr=[`on`,`shed`,`restoring`,`override`,`locked_out`,`unmanaged`,`undetermined`],nr=new Set([`unavailable`,`unknown`]);function rr(e){let t=new Map;for(let n of Object.values(e.entities??{})){if(n.platform!==er||!n.device_id||!n.translation_key)continue;let e=t.get(n.device_id)??new Map;e.set(n.translation_key,n.entity_id),t.set(n.device_id,e)}return t}function X(e,t){return t===void 0?void 0:e.states?.[t]}function Z(e){return e===void 0||nr.has(e.state)?void 0:e.state}function ir(e){return typeof e==`string`?e:``}function ar(e){return typeof e==`string`&&!Number.isNaN(Date.parse(e))?e:void 0}function or(e){if(typeof e==`number`)return Number.isFinite(e)?e:void 0;if(typeof e!=`string`||e.trim()===``)return;let t=Number(e);return Number.isFinite(t)?t:void 0}function sr(e){let t=e.identifiers;if(Array.isArray(t)){for(let e of t)if(Array.isArray(e)&&e.length===2&&e[0]===er&&typeof e[1]==`string`)return e[1]}}function Q(e){return e.name_by_user||e.name||e.id}function cr(e,t){if(t===void 0)return;let n=X(e,t),r=n?.attributes?.options;return{entityId:t,options:Array.isArray(r)?r.filter(e=>typeof e==`string`):[],current:Z(n)??``,available:Z(n)!==void 0}}function lr(e,t,n){let r=n.get(`status`)??``,i=X(e,r),a=Z(i),o=a!==void 0,s=i?.attributes??{},c=o?tr.includes(a)?a:`undetermined`:`unavailable`,l={deviceId:t.id,name:Q(t),statusEntityId:r,state:c,available:o,reasonText:o?ir(s.reason_text):``,turnOnRequested:o&&s.turn_on_requested===!0,tierName:ir(s.tier),tierLevel:or(s.tier_level)??0},u=sr(t);u!==void 0&&(l.subentryId=u);let d=o?ar(s.eta):void 0;d!==void 0&&(l.etaIso=d);let f=o?ar(s.override_until):void 0;f!==void 0&&(l.overrideUntilIso=f);let p=cr(e,n.get(`override`));return p!==void 0&&(l.override=p),l}function ur(e,t,n){let r=n.get(`generator_state`)??``,i=X(e,r);return{deviceId:t.id,name:Q(t),stateEntityId:r,state:Z(i)??`unavailable`,mayStart:i?.attributes?.household_may_start===!0&&Z(i)!==void 0}}function dr(e,t,n){let r=n.get(`supply_source`),i=X(e,r),a={deviceId:t.id,name:Q(t),supplyText:Z(i)??``,monitorOnly:i?.attributes?.monitor_only===!0,loads:[],generators:[]},o=sr(t);o!==void 0&&(a.entryId=o),r!==void 0&&(a.supplyEntityId=r);let s=or(Z(X(e,n.get(`battery_runtime`))));s!==void 0&&(a.batteryRuntimeH=s);let c=cr(e,n.get(`pause`));return c!==void 0&&(a.pause=c),a}function ei(e){let t=rr(e),n=e.devices??{},r=new Map;for(let[i,a]of t){let t=n[i];t!==void 0&&a.has(`supply_source`)&&r.set(i,dr(e,t,a))}for(let[i,a]of t){let t=n[i],o=t?.via_device_id?r.get(t.via_device_id):void 0;t!==void 0&&o!==void 0&&(a.has(`status`)&&o.loads.push(lr(e,t,a)),a.has(`generator_state`)&&o.generators.push(ur(e,t,a)))}let i=(e,t)=>e.name.localeCompare(t.name);for(let e of r.values())e.loads.sort((e,t)=>Number(!e.available)-Number(!t.available)||e.tierLevel-t.tierLevel||i(e,t)),e.generators.sort(i);return[...r.values()].sort(i)}var ti=3e4;function ni(e){return e instanceof Error?e.message:typeof e==`string`?e:typeof e==`object`&&e&&`message`in e&&typeof e.message==`string`?e.message:``}var ri=class{constructor(e,t){this._host=e,this._getHass=t,this.error=void 0,this.now=new Date,e.addController(this)}hostConnected(){this._timer===void 0&&(this._timer=setInterval(()=>{this.now=new Date,this._host.requestUpdate()},ti))}hostDisconnected(){this._timer!==void 0&&clearInterval(this._timer),this._timer=void 0}onSelect(e){this._call(`select`,`select_option`,{option:e.detail.option},{entity_id:e.detail.entityId})}onGenerator(e){let{deviceId:t,kind:n}=e.detail;this._call(`load_shedder`,`generator_${n}`,{},{device_id:t})}async _call(e,t,n,r){try{await this._getHass()?.callService(e,t,n,r,!1),this.error=void 0}catch(e){this.error=ni(e)}this._host.requestUpdate()}};function ii(e,t,n){let r={type:`load_shedder/subscribe_status`};return t!==void 0&&(r.entry_id=t),e.connection.subscribeMessage(n,r,{resubscribe:!1})}function ai(e){return e.callWS({type:`load_shedder/version`})}var oi=1e3,si=3e4;function ci(e){return typeof e==`object`&&!!e}var $=e=>typeof e==`string`;function li(e){let t={...e};return typeof t.tier_level==`number`&&Number.isFinite(t.tier_level)||delete t.tier_level,$(t.tier)||delete t.tier,t}function ui(e){let t=e=>Array.isArray(e)?e.filter(ci):[],n=t(e.recent).filter(e=>$(e.text)&&$(e.time));return{...e,loads:t(e.loads).map(li),recent:n}}q(`load-shedder-household-panel`,class extends U{static{this.properties={narrow:{type:Boolean},route:{attribute:!1},panel:{attribute:!1},_sites:{state:!0},_selected:{state:!0},_feed:{state:!0},_build:{state:!0},_lost:{state:!0}}}static{this.styles=[G,o`
      :host {
        display: block;
        min-block-size: 100%;
        background: var(--primary-background-color, transparent);
      }
      .ls-header {
        display: flex;
        align-items: center;
        gap: var(--ls-gap);
        min-block-size: 56px;
        padding-inline: 8px;
        background: var(--app-header-background-color, var(--ls-surface));
        color: var(--app-header-text-color, var(--ls-text));
        border-block-end: 1px solid var(--ls-divider);
      }
      .ls-header-title {
        flex: 1 1 auto;
        min-inline-size: 0;
        font-size: 1.2em;
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .ls-admin-link {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 12px;
        color: inherit;
        text-decoration: none;
        border-radius: var(--ls-radius);
      }
      select {
        box-sizing: border-box;
        min-block-size: 48px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-body {
        display: grid;
        gap: var(--ls-gap);
        max-inline-size: 960px;
        margin-inline: auto;
        padding-block: 16px;
        padding-inline: 16px;
      }
      h2,
      h3 {
        margin: 0;
        padding-block-start: 8px;
        font-size: 1.05em;
      }
      h2 {
        font-size: 1.2em;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: 4px;
      }
      li {
        display: flex;
        flex-wrap: wrap;
        gap: var(--ls-gap);
        min-block-size: 48px;
        align-items: center;
        overflow-wrap: anywhere;
      }
      .ls-time {
        color: var(--ls-text-secondary);
        font-variant-numeric: tabular-nums;
      }
    `]}constructor(){super(),this.reload=()=>location.reload(),this._translator=dn(`en`),this._watch=[],this._actions=new ri(this,()=>this._hass),this._generation=0,this._running=!1,this._attempt=0,this._firstEvent=!1,this._onDisconnected=()=>{this._running&&(this._lost=!0)},this._onReady=()=>{let e=this._hass;if(!this._running||e===void 0)return;this._generation+=1,this._retry!==void 0&&clearTimeout(this._retry),this._retry=void 0;let t=this._unsubscribe;this._unsubscribe=void 0;try{Promise.resolve(t?.()).catch(()=>void 0)}catch{}this._attempt=0,this._connect(e,this._generation,!0)},this.narrow=!1,this._sites=[],this._selected=void 0,this._feed=void 0,this._build=``,this._lost=!1}set hass(e){let t=this._hass;this._hass=e,this._start(),t!==void 0&&t.entities===e.entities&&t.devices===e.devices&&t.language===e.language&&this._watch.every(([t,n])=>e.states?.[t]===n)||(t?.language!==e.language&&(this._translator=dn(e.language)),this._watch=Object.values(e.entities??{}).filter(e=>e.platform===`load_shedder`).map(t=>[t.entity_id,e.states?.[t.entity_id]]),this._sites=ei(e))}connectedCallback(){super.connectedCallback(),this._start()}disconnectedCallback(){super.disconnectedCallback(),this._stop()}_start(){let e=this._hass;!this._running&&e!==void 0&&this.isConnected&&(this._running=!0,this._listening=e.connection,this._listening?.addEventListener?.(`disconnected`,this._onDisconnected),this._listening?.addEventListener?.(`ready`,this._onReady),this._connect(e,++this._generation,!1),this._readBuild(e,this._generation))}_stop(){this._running=!1,this._generation+=1,this._listening?.removeEventListener?.(`disconnected`,this._onDisconnected),this._listening?.removeEventListener?.(`ready`,this._onReady),this._listening=void 0,this._retry!==void 0&&clearTimeout(this._retry),this._retry=void 0,this._unsubscribe?.(),this._unsubscribe=void 0,this._attempt=0,this._feedVersion=void 0,this._firstEvent=!1}_connect(e,t,n){this._firstEvent=n,ii(e,void 0,n=>{t===this._generation&&this._onFeed(n,e)}).then(e=>{t===this._generation?(this._unsubscribe=e,this._attempt=0,this._lost=!1):e()},()=>{if(t!==this._generation)return;this._lost=!0;let n=Math.min(oi*2**this._attempt,si);this._attempt+=1,this._retry=setTimeout(()=>{this._retry=void 0,t===this._generation&&this._connect(this._hass??e,t,!0)},n)})}_readBuild(e,t){ai(e).then(e=>{t===this._generation&&typeof e?.build==`string`&&(this._build=e.build)},()=>void 0)}_onFeed(e,t){typeof e==`object`&&e&&Array.isArray(e.sites)&&(this._lost=!1,this._feed={...e,sites:e.sites.filter(ci).map(ui)},(this._firstEvent||this._feedVersion!==void 0&&this._feedVersion!==e.version)&&this._readBuild(this._hass??t,this._generation),this._firstEvent=!1,this._feedVersion=e.version)}_site(){return this._sites.find(e=>e.deviceId===this._selected)??this._sites[0]}_feedSite(e){let t=this._feed?.sites??[];return e.entryId===void 0?t.find(t=>t.name===e.name)??(t.length===1&&this._sites.length===1?t[0]:void 0):t.find(t=>t.entry_id===e.entryId)}_groups(e,t){let n=new Map,r=new Set;for(let i of e.loads){let e=i.subentryId===void 0?t?.loads.find(e=>e.name===i.name):t?.loads.find(e=>e.id===i.subentryId),a=e?.tier_level??i.tierLevel;e?.tier_level!==void 0&&r.add(a);let o=e?.tier??i.tierName,s=n.get(a)??{level:a,name:``,loads:[]};s.name===``&&(s.name=o),s.loads.push(i),n.set(a,s)}for(let e of n.values())e.loads.sort((e,t)=>Number(!e.available)-Number(!t.available));let i=e=>Number(!r.has(e.level)&&e.loads.every(e=>!e.available));return[...n.values()].sort((e,t)=>i(e)-i(t)||e.level-t.level)}willUpdate(){this.setAttribute(`dir`,this._translator.dir)}_header(e){let{t}=this._translator,n=this._isAdmin()&&e?this._feedSite(e)?.entry_id:void 0;return N`<div class="ls-header">
      ${this.narrow?N`<button
              type="button"
              aria-label=${t(`panel.menu`)}
              @click=${()=>K(this,`hass-toggle-menu`,void 0)}
            >
              ${W(`mdi:menu`)}
            </button>`:F}
      <div class="ls-header-title">${e?.name??`Load Shedder`}</div>
      ${this._sites.length>1?N`<select
              aria-label=${t(`panel.site`)}
              @change=${e=>this._selected=e.target.value}
            >
              ${this._sites.map(t=>N`<option value=${t.deviceId} ?selected=${t.deviceId===e?.deviceId}>${t.name}</option>`)}
            </select>`:F}
      ${n?N`<a class="ls-admin-link" href=${`/load-shedder-admin?config_entry=${encodeURIComponent(n)}`}>
              ${W(`mdi:cog`)}<span>${t(`panel.admin`)}</span>
            </a>`:F}
    </div>`}_isAdmin(){return this._hass?.user?.is_admin===!0}_banners(){let{t:e}=this._translator;return N`
      ${this._build!==``&&this._build!==`585aa4ff8cc9`?N`<ls-banner
              kind="warning"
              .text=${e(`banner.reload_needed`)}
              .actionLabel=${e(`banner.reload`)}
              @ls-banner-action=${()=>this.reload()}
            ></ls-banner>`:F}
      ${this._lost?N`<ls-banner kind="warning" .text=${e(`banner.connection_lost`)}></ls-banner>`:F}
      ${this._actions.error===void 0?F:N`<ls-banner
              kind="warning"
              .text=${this._actions.error===``?e(`common.error_generic`):e(`common.error`,{message:this._actions.error})}
            ></ls-banner>`}
      ${this._feed===void 0&&!this._lost?N`<ls-banner kind="info" .text=${e(`panel.connecting`)}></ls-banner>`:F}
    `}render(){if(this._hass===void 0)return F;let{t:e,lang:t}=this._translator,n=this._site();if(n===void 0)return N`${this._header(void 0)}
        <div class="ls-body"><ls-banner kind="info" .text=${e(`common.not_set_up`)}></ls-banner></div>`;let r=this._feedSite(n),i=this._groups(n,r),a=r?.recent??[],o=e(r===void 0?`recent.unavailable`:`recent.empty`);return N`
      ${this._header(n)}
      <div
        class="ls-body ls-container"
        @ls-select-option=${e=>this._actions.onSelect(e)}
        @ls-generator-request=${e=>this._actions.onGenerator(e)}
      >
        ${this._banners()}
        <ls-supply-header .site=${n} .t=${e}></ls-supply-header>
        ${n.pause===void 0?F:N`<ls-pause-control .pause=${n.pause} .t=${e}></ls-pause-control>`}
        ${n.generators.length===0?F:N`<div class="ls-grid">
                ${n.generators.map(t=>N`<ls-generator-controls .generator=${t} .t=${e}></ls-generator-controls>`)}
              </div>`}
        <h2>${e(`loads.title`)}</h2>
        ${n.loads.length===0?N`<div class="ls-secondary">${e(`loads.empty`)}</div>`:F}
        ${i.map(n=>N`<h3>${n.name===``?e(`tier.none`):e(`tier.heading`,{name:n.name})}</h3>
              <div class="ls-grid">
                ${n.loads.map(n=>N`<ls-load-row .load=${n} .now=${this._actions.now} .t=${e} .lang=${t}></ls-load-row>`)}
              </div>`)}
        <h2>${e(`recent.title`)}</h2>
        ${a.length===0?N`<div class="ls-secondary">${o}</div>`:N`<ul>
                ${a.map(e=>N`<li><span class="ls-time">${nn(e.time,t)}</span><span>${e.text}</span></li>`)}
              </ul>`}
      </div>
    `}});