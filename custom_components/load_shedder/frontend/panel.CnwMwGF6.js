var e=globalThis,t=e.ShadowRoot&&(e.ShadyCSS===void 0||e.ShadyCSS.nativeShadow)&&`adoptedStyleSheets`in Document.prototype&&`replace`in CSSStyleSheet.prototype,n=Symbol(),r=new WeakMap,i=class{constructor(e,t,r){if(this._$cssResult$=!0,r!==n)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,n=this.t;if(t&&e===void 0){let t=n!==void 0&&n.length===1;t&&(e=r.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),t&&r.set(n,e))}return e}toString(){return this.cssText}},a=e=>new i(typeof e==`string`?e:e+``,void 0,n),o=(e,...t)=>new i(e.length===1?e[0]:t.reduce((t,n,r)=>t+(e=>{if(!0===e._$cssResult$)return e.cssText;if(typeof e==`number`)return e;throw Error(`Value passed to 'css' function must be a 'css' function result: `+e+`. Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.`)})(n)+e[r+1],e[0]),e,n),s=(n,r)=>{if(t)n.adoptedStyleSheets=r.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let t of r){let r=document.createElement(`style`),i=e.litNonce;i!==void 0&&r.setAttribute(`nonce`,i),r.textContent=t.cssText,n.appendChild(r)}},c=t?e=>e:e=>e instanceof CSSStyleSheet?(e=>{let t=``;for(let n of e.cssRules)t+=n.cssText;return a(t)})(e):e,{is:l,defineProperty:u,getOwnPropertyDescriptor:d,getOwnPropertyNames:f,getOwnPropertySymbols:p,getPrototypeOf:ee}=Object,m=globalThis,te=m.trustedTypes,ne=te?te.emptyScript:``,re=m.reactiveElementPolyfillSupport,h=(e,t)=>e,g={toAttribute(e,t){switch(t){case Boolean:e=e?ne:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e)}return e},fromAttribute(e,t){let n=e;switch(t){case Boolean:n=e!==null;break;case Number:n=e===null?null:Number(e);break;case Object:case Array:try{n=JSON.parse(e)}catch{n=null}}return n}},ie=(e,t)=>!l(e,t),ae={attribute:!0,type:String,converter:g,reflect:!1,useDefault:!1,hasChanged:ie};Symbol.metadata??=Symbol(`metadata`),m.litPropertyMetadata??=new WeakMap;var _=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=ae){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&u(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:i}=d(this.prototype,e)??{get(){return this[t]},set(e){this[t]=e}};return{get:r,set(t){let a=r?.call(this);i?.call(this,t),this.requestUpdate(e,a,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??ae}static _$Ei(){if(this.hasOwnProperty(h(`elementProperties`)))return;let e=ee(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(h(`finalized`)))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(h(`properties`))){let e=this.properties,t=[...f(e),...p(e)];for(let n of t)this.createProperty(n,e[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[e,n]of t)this.elementProperties.set(e,n)}this._$Eh=new Map;for(let[e,t]of this.elementProperties){let n=this._$Eu(e,t);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let e of n)t.unshift(c(e))}else e!==void 0&&t.push(c(e));return t}static _$Eu(e,t){let n=t.attribute;return!1===n?void 0:typeof n==`string`?n:typeof e==`string`?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return s(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&!0===n.reflect){let i=(n.converter?.toAttribute===void 0?g:n.converter).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(r):this.setAttribute(r,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let e=n.getPropertyOptions(r),i=typeof e.converter==`function`?{fromAttribute:e.converter}:e.converter?.fromAttribute===void 0?g:e.converter;this._$Em=r;let a=i.fromAttribute(t,e.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(e,t,n,r=!1,i){if(e!==void 0){let a=this.constructor;if(!1===r&&(i=this[e]),n??=a.getPropertyOptions(e),!((n.hasChanged??ie)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,n))))return;this.C(e,t,n)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:i},a){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,a??t??this[e]),!0!==i||a!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),!0===r&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[e,t]of this._$Ep)this[e]=t;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[t,n]of e){let{wrapped:e}=n,r=this[t];!0!==e||this._$AL.has(t)||r===void 0||this.C(t,void 0,n,r)}}let e=!1,t=this._$AL;try{(e=this.shouldUpdate(t))?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(t){throw e=!1,this._$EM(),t}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(e){}firstUpdated(e){}};_.elementStyles=[],_.shadowRootOptions={mode:`open`},_[h(`elementProperties`)]=new Map,_[h(`finalized`)]=new Map,re?.({ReactiveElement:_}),(m.reactiveElementVersions??=[]).push(`2.1.2`);var v=globalThis,y=e=>e,b=v.trustedTypes,oe=b?b.createPolicy(`lit-html`,{createHTML:e=>e}):void 0,se=`$lit$`,x=`lit$${Math.random().toFixed(9).slice(2)}$`,ce=`?`+x,le=`<${ce}>`,S=document,C=()=>S.createComment(``),w=e=>e===null||typeof e!=`object`&&typeof e!=`function`,T=Array.isArray,ue=e=>T(e)||typeof e?.[Symbol.iterator]==`function`,E=`[ 	
\f\r]`,D=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,de=/-->/g,et=/>/g,O=RegExp(`>|${E}(?:([^\\s"'>=/]+)(${E}*=${E}*(?:[^ 	
\r"'\`<>=]|("|')|))|$)`,`g`),tt=/'/g,nt=/"/g,rt=/^(?:script|style|textarea|title)$/i,k=(e=>(t,...n)=>({_$litType$:e,strings:t,values:n}))(1),A=Symbol.for(`lit-noChange`),j=Symbol.for(`lit-nothing`),it=new WeakMap,M=S.createTreeWalker(S,129);function at(e,t){if(!T(e)||!e.hasOwnProperty(`raw`))throw Error(`invalid template strings array`);return oe===void 0?t:oe.createHTML(t)}var ot=(e,t)=>{let n=e.length-1,r=[],i,a=t===2?`<svg>`:t===3?`<math>`:``,o=D;for(let t=0;t<n;t++){let n=e[t],s,c,l=-1,u=0;for(;u<n.length&&(o.lastIndex=u,(c=o.exec(n))!==null);)u=o.lastIndex,o===D?c[1]===`!--`?o=de:c[1]===void 0?c[2]===void 0?c[3]!==void 0&&(o=O):(rt.test(c[2])&&(i=RegExp(`</`+c[2],`g`)),o=O):o=et:o===O?c[0]===`>`?(o=i??D,l=-1):c[1]===void 0?l=-2:(l=o.lastIndex-c[2].length,s=c[1],o=c[3]===void 0?O:c[3]===`"`?nt:tt):o===nt||o===tt?o=O:o===de||o===et?o=D:(o=O,i=void 0);let d=o===O&&e[t+1].startsWith(`/>`)?` `:``;a+=o===D?n+le:l>=0?(r.push(s),n.slice(0,l)+se+n.slice(l)+x+d):n+x+(l===-2?t:d)}return[at(e,a+(e[n]||`<?>`)+(t===2?`</svg>`:t===3?`</math>`:``)),r]},N=class e{constructor({strings:t,_$litType$:n},r){let i;this.parts=[];let a=0,o=0,s=t.length-1,c=this.parts,[l,u]=ot(t,n);if(this.el=e.createElement(l,r),M.currentNode=this.el.content,n===2||n===3){let e=this.el.content.firstChild;e.replaceWith(...e.childNodes)}for(;(i=M.nextNode())!==null&&c.length<s;){if(i.nodeType===1){if(i.hasAttributes())for(let e of i.getAttributeNames())if(e.endsWith(se)){let t=u[o++],n=i.getAttribute(e).split(x),r=/([.?@])?(.*)/.exec(t);c.push({type:1,index:a,name:r[2],strings:n,ctor:r[1]===`.`?ct:r[1]===`?`?lt:r[1]===`@`?ut:I}),i.removeAttribute(e)}else e.startsWith(x)&&(c.push({type:6,index:a}),i.removeAttribute(e));if(rt.test(i.tagName)){let e=i.textContent.split(x),t=e.length-1;if(t>0){i.textContent=b?b.emptyScript:``;for(let n=0;n<t;n++)i.append(e[n],C()),M.nextNode(),c.push({type:2,index:++a});i.append(e[t],C())}}}else if(i.nodeType===8){if(i.data===ce)c.push({type:2,index:a});else{let e=-1;for(;(e=i.data.indexOf(x,e+1))!==-1;)c.push({type:7,index:a}),e+=x.length-1}}a++}}static createElement(e,t){let n=S.createElement(`template`);return n.innerHTML=e,n}};function P(e,t,n=e,r){if(t===A)return t;let i=r===void 0?n._$Cl:n._$Co?.[r],a=w(t)?void 0:t._$litDirective$;return i?.constructor!==a&&(i?._$AO?.(!1),a===void 0?i=void 0:(i=new a(e))._$AT(e,n,r),r===void 0?n._$Cl=i:(n._$Co??=[])[r]=i),i!==void 0&&(t=P(e,i._$AS(e,t.values),i,r)),t}var st=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??S).importNode(t,!0);M.currentNode=r;let i=M.nextNode(),a=0,o=0,s=n[0];for(;s!==void 0;){if(a===s.index){let t;s.type===2?t=new F(i,i.nextSibling,this,e):s.type===1?t=new s.ctor(i,s.name,s.strings,this,e):s.type===6&&(t=new dt(i,this,e)),this._$AV.push(t),s=n[++o]}a!==s?.index&&(i=M.nextNode(),a++)}return M.currentNode=S,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings===void 0?n._$AI(e[t]):(n._$AI(e,n,t),t+=n.strings.length-2)),t++}},F=class e{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=j,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=P(this,e,t),w(e)?e===j||e==null||e===``?(this._$AH!==j&&this._$AR(),this._$AH=j):e!==this._$AH&&e!==A&&this._(e):e._$litType$===void 0?e.nodeType===void 0?ue(e)?this.k(e):this._(e):this.T(e):this.$(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==j&&w(this._$AH)?this._$AA.nextSibling.data=e:this.T(S.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n==`number`?this._$AC(e):(n.el===void 0&&(n.el=N.createElement(at(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let e=new st(r,this),n=e.u(this.options);e.p(t),this.T(n),this._$AH=e}}_$AC(e){let t=it.get(e.strings);return t===void 0&&it.set(e.strings,t=new N(e)),t}k(t){T(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,i=0;for(let a of t)i===n.length?n.push(r=new e(this.O(C()),this.O(C()),this,this.options)):r=n[i],r._$AI(a),i++;i<n.length&&(this._$AR(r&&r._$AB.nextSibling,i),n.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let t=y(e).nextSibling;y(e).remove(),e=t}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},I=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,i){this.type=1,this._$AH=j,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=i,n.length>2||n[0]!==``||n[1]!==``?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=j}_$AI(e,t=this,n,r){let i=this.strings,a=!1;if(i===void 0)e=P(this,e,t,0),(a=!w(e)||e!==this._$AH&&e!==A)&&(this._$AH=e);else{let r=e,o,s;for(e=i[0],o=0;o<i.length-1;o++)(s=P(this,r[n+o],t,o))===A&&(s=this._$AH[o]),a||=!w(s)||s!==this._$AH[o],s===j?e=j:e!==j&&(e+=(s??``)+i[o+1]),this._$AH[o]=s}a&&!r&&this.j(e)}j(e){e===j?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??``)}},ct=class extends I{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===j?void 0:e}},lt=class extends I{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==j)}},ut=class extends I{constructor(e,t,n,r,i){super(e,t,n,r,i),this.type=5}_$AI(e,t=this){if((e=P(this,e,t,0)??j)===A)return;let n=this._$AH,r=e===j&&n!==j||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==j&&(n===j||r);r&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH==`function`?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},dt=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){P(this,e)}};(0,v.litHtmlPolyfillSupport)?.(N,F),(v.litHtmlVersions??=[]).push(`3.3.3`);var en=(e,t,n)=>{let r=n?.renderBefore??t,i=r._$litPart$;if(i===void 0){let e=n?.renderBefore??null;r._$litPart$=i=new F(t.insertBefore(C(),e),e,void 0,n??{})}return i._$AI(e),i},L=globalThis,R=class extends _{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=en(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return A}};R._$litElement$=!0,R.finalized=!0,L.litElementHydrateSupport?.({LitElement:R}),(0,L.litElementPolyfillSupport)?.({LitElement:R}),(L.litElementVersions??=[]).push(`4.2.2`);var tn={"power-plug":`🔌`,"power-plug-off":`⊘`,"power-plug-off-outline":`⭘`,battery:`🔋`,"transmission-tower":`⌁`,flash:`⚡️`,"solar-power":`☀️`,"generator-stationary":`⚙️`,"clock-outline":`🕒`,lock:`🔒`,"help-circle":`❓`,"alert-circle-outline":`⚠️`,"information-outline":`ℹ️`,pause:`⏸️`,play:`▶️`,"check-circle":`✔️`,"close-circle":`✖️`,"format-list-numbered":`☰`,engine:`⚙️`,"battery-alert":`🪫`,history:`🕒`,"filter-off-outline":`⊘`,menu:`☰`,"dots-vertical":`⋮`,"arrow-left":`←`,"chevron-right":`›`},nn=`•`;function z(e){return customElements.get(`ha-icon`)===void 0?k`<span class="ls-icon" aria-hidden="true">${tn[e.replace(/^mdi:/,``)]??nn}</span>`:k`<ha-icon class="ls-icon" icon=${e.trim()===``?`mdi:help-circle`:e} aria-hidden="true"></ha-icon>`}function rn(e){window.history.pushState(null,``,e),window.dispatchEvent(new CustomEvent(`location-changed`,{detail:{replace:!1}}))}var B=o`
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
    --ls-space-1: var(--ha-space-1, 4px);
    --ls-space-2: var(--ha-space-2, 8px);
    --ls-space-3: var(--ha-space-3, 12px);
    --ls-space-4: var(--ha-space-4, 16px);
    --ls-space-5: var(--ha-space-5, 20px);
    --ls-space-6: var(--ha-space-6, 24px);
    --ls-space-7: var(--ha-space-7, 28px);
    --ls-space-8: var(--ha-space-8, 32px);
    --ls-font-title: 1.25rem;
    --ls-font-heading: 1.05rem;
    --ls-font-body: 1rem;
    --ls-font-small: 0.875rem;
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
`;function V(e,t,n){e.dispatchEvent(new CustomEvent(t,{detail:n,bubbles:!0,composed:!0}))}function H(e,t){customElements.get(e)||customElements.define(e,t)}H(`ls-button`,class extends R{static{this.properties={variant:{type:String},busy:{type:Boolean},disabled:{type:Boolean},label:{type:String},accessibleLabel:{type:String},icon:{type:String}}}static{this.styles=o`
    ${B}
    :host {
      display: inline-block;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ls-space-2);
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      padding-block: var(--ls-space-2);
      padding-inline: var(--ls-space-4);
      font: inherit;
      font-weight: 500;
      border-radius: 24px;
      border: 1px solid transparent;
      cursor: pointer;
      background: transparent;
      color: var(--ls-accent);
    }
    button.filled {
      background: var(--ls-accent);
      color: var(--ls-accent-text);
      border-color: var(--ls-accent);
    }
    button.outlined {
      border-color: var(--ls-accent);
    }
    button.danger {
      background: var(--ls-error);
      color: var(--ls-accent-text);
      border-color: var(--ls-error);
    }
    button.danger-outlined {
      border-color: var(--ls-error);
      color: var(--ls-error);
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: 2px;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button[aria-busy="true"] {
      cursor: progress;
    }
    .spinner {
      inline-size: 1em;
      block-size: 1em;
      border: 2px solid currentcolor;
      border-block-start-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .spinner {
        animation: none;
      }
    }
  `}constructor(){super(),this._guard=e=>{(this.busy||this.disabled)&&(e.stopImmediatePropagation(),e.preventDefault())},this.variant=`outlined`,this.busy=!1,this.disabled=!1,this.label=``,this.accessibleLabel=``,this.addEventListener(`click`,this._guard,!0)}render(){let e=this.busy?k`<span class="spinner" aria-hidden="true"></span>`:this.icon===void 0||this.icon===``?j:z(this.icon);return k`<button
      type="button"
      class=${this.variant}
      ?disabled=${this.disabled}
      aria-label=${this.accessibleLabel===``?j:this.accessibleLabel}
      aria-busy=${this.busy?`true`:j}
    >
      ${e}<span>${this.label}</span>
    </button>`}focus(e){this.shadowRoot?.querySelector(`button`)?.focus(e)}});var an={info:`mdi:information-outline`,warning:`mdi:alert-circle-outline`,error:`mdi:close-circle`,success:`mdi:check-circle`};H(`ls-alert`,class extends R{static{this.properties={tone:{type:String},text:{type:String},heading:{type:String},actionLabel:{type:String},actionBusy:{type:Boolean},quiet:{type:Boolean}}}static{this.styles=o`
    ${B}
    .alert {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      min-inline-size: 0;
      padding-block: 10px;
      padding-inline: 12px;
      border-radius: 10px;
      background: color-mix(in srgb, var(--ls-alert-color) 14%, var(--ls-surface));
      overflow-wrap: anywhere;
    }
    .alert .ls-icon {
      color: var(--ls-alert-color);
    }
    .info {
      --ls-alert-color: var(--ls-info);
    }
    .warning {
      --ls-alert-color: var(--ls-warning);
    }
    .error {
      --ls-alert-color: var(--ls-error);
    }
    .success {
      --ls-alert-color: var(--ls-success);
    }
  `}constructor(){super(),this.tone=`info`,this.text=``}render(){if(this.text===``&&this.childElementCount===0)return j;let e=!this.quiet&&(this.tone===`error`||this.tone===`warning`)?`alert`:`status`,t=this.actionLabel??``;return k`<div class="alert ${this.tone}" role=${e}>
      ${z(an[this.tone])}<span class="ls-grow"
        >${this.heading===void 0||this.heading===``?j:k`<b>${this.heading}</b> `}${this.text}<slot
        ></slot></span
      >${t===``?j:k`<ls-button
              variant="outlined"
              .label=${t}
              ?busy=${this.actionBusy===!0}
              @click=${()=>V(this,`ls-alert-action`,void 0)}
            ></ls-button>`}
    </div>`}}),H(`ls-banner`,class extends R{static{this.properties={kind:{type:String},text:{type:String},actionLabel:{type:String}}}static{this.styles=o`
    :host {
      display: block;
    }
  `}constructor(){super(),this.kind=`info`,this.text=``,this.actionLabel=``}render(){return this.text===``?j:k`<ls-alert
      .tone=${this.kind===`warning`?`warning`:`info`}
      .text=${this.text}
      .actionLabel=${this.actionLabel}
      @ls-alert-action=${e=>{e.stopPropagation(),V(this,`ls-banner-action`,void 0)}}
    ></ls-alert>`}});var on={numberingSystem:`latn`};function U(e,t){let n=Math.floor(e/60),r=e%60;return n===0?t(`duration.min`,{n:r}):r===0?t(`duration.hour`,{n}):t(`duration.hour_min`,{h:n,m:r})}function sn(e,t,n){if(e===void 0)return``;let r=(Date.parse(e)-t.getTime())/1e3;return r>0?U(Math.ceil(r/60),n):``}function W(e,t){let n=new Date(e);if(Number.isNaN(n.getTime()))return``;let r={timeStyle:`short`,...on};try{return new Intl.DateTimeFormat(t,r).format(n)}catch{return new Intl.DateTimeFormat(`en`,r).format(n)}}function G(e,t){if(!e.startsWith(t))return;let n=e.slice(t.length),r=/^\d+$/.test(n)?Number(n):NaN;return r>0?r:void 0}H(`ls-card`,class extends R{static{this.properties={heading:{type:String},headingNote:{type:String},level:{type:Number},_hasActions:{state:!0}}}static{this.styles=o`
    ${B}
    :host {
      display: block;
      box-sizing: border-box;
      min-inline-size: 0;
      background: var(--ls-surface);
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: var(--ha-card-border-radius, 12px);
      box-shadow: var(--ha-card-box-shadow, none);
    }
    .card {
      padding-block: var(--ls-space-4);
      padding-inline: var(--ls-space-4);
      min-inline-size: 0;
    }
    h2,
    h3 {
      margin-block: 0 var(--ls-space-2);
      margin-inline: 0;
      font-size: var(--ls-font-heading);
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    h2:focus,
    h3:focus {
      outline: none;
    }
    h2:focus-visible,
    h3:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: 2px;
    }
    .note {
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-small);
      font-weight: 400;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ls-space-2);
      margin-block-start: var(--ls-space-4);
    }
  `}constructor(){super(),this._onActionsChange=e=>{this._hasActions=e.target.assignedNodes({flatten:!0}).length>0},this.level=2,this._hasActions=!1}firstUpdated(){this._hasActions=this.querySelector(`:scope > [slot="actions"]`)!==null}focusHeading(){this.renderRoot.querySelector(`h2, h3`)?.focus()}render(){let e=this.heading??``,t=this.headingNote??``,n=t===``?e:k`${e} <span class="note">${t}</span>`;return k`<div class="card">
      ${e===``?j:this.level===3?k`<h3 tabindex="-1">${n}</h3>`:k`<h2 tabindex="-1">${n}</h2>`}
      <slot></slot>
      <slot name="actions" class=${this._hasActions?`actions`:``} @slotchange=${this._onActionsChange}></slot>
    </div>`}});var cn={ok:`mdi:check-circle`,warning:`mdi:alert-circle-outline`,error:`mdi:close-circle`,neutral:`mdi:information-outline`};H(`ls-status-pill`,class extends R{static{this.properties={tone:{type:String},label:{type:String},icon:{type:String}}}static{this.styles=o`
    ${B}
    :host {
      display: inline-block;
      min-inline-size: 0;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: var(--ls-space-1);
      padding-block: 2px;
      padding-inline: var(--ls-space-2);
      --ls-pill-tint: color-mix(in srgb, var(--ls-pill-color) 16%, transparent);
      background: var(--ls-pill-tint);
      border: 0;
      border-radius: 10px;
      color: color-mix(in srgb, var(--ls-pill-color) 40%, var(--ls-text));
      font-size: 12px;
      font-weight: 500;
      overflow-wrap: break-word;
    }
    .pill .ls-icon {
      color: inherit;
      --mdc-icon-size: 14px;
    }
    .ok {
      --ls-pill-color: var(--ls-success);
    }
    .warning {
      --ls-pill-color: var(--ls-warning);
    }
    .error {
      --ls-pill-color: var(--ls-error);
    }
    .neutral {
      --ls-pill-color: var(--ls-text-secondary);
    }
  `}constructor(){super(),this.tone=`neutral`,this.label=``}render(){let e=this.icon===void 0||this.icon===``?cn[this.tone]:this.icon;return k`<span class="pill ${this.tone}">${z(e)}<span>${this.label}</span></span>`}});var ln={running:`ok`,failed:`error`,unavailable:`neutral`},un={idle:`mdi:generator-stationary`,start_requested:`mdi:clock-outline`,starting:`mdi:clock-outline`,running:`mdi:play`,cooldown:`mdi:pause`,failed:`mdi:close-circle`,unavailable:`mdi:alert-circle-outline`};H(`ls-generator-controls`,class extends R{static{this.properties={generator:{attribute:!1},t:{attribute:!1}}}static{this.styles=B}constructor(){super(),this.t=e=>e}request(e){this.generator!==void 0&&V(this,`ls-generator-request`,{deviceId:this.generator.deviceId,kind:e})}render(){let e=this.generator;if(e===void 0)return j;let t=this.t,n=`generator.state.${e.state}`,r=t(n)===n?e.state:t(n);return k`
      <div class="ls-row">
        <span class="ls-grow">${e.name}</span>
        <ls-status-pill
          tone=${ln[e.state]??`neutral`}
          icon=${un[e.state]??`mdi:help-circle`}
          label=${r}
        ></ls-status-pill>
      </div>
      ${e.mayStart?k`<div class="ls-row">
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
            </div>`:j}
    `}}),H(`ls-meter`,class extends R{static{this.properties={value:{attribute:!1},label:{type:String},name:{type:String},warnAt:{type:Number},errorAt:{type:Number},markAt:{attribute:!1}}}static{this.styles=o`
    ${B}
    :host {
      display: block;
    }
    .track {
      position: relative;
    }
    .mark {
      position: absolute;
      inset-block: -4px;
      inline-size: 2px;
      background: var(--ls-text);
      border-radius: 1px;
    }
    .bar {
      block-size: 10px;
      border-radius: 5px;
      background: var(--ls-divider);
      overflow: hidden;
    }
    .fill {
      block-size: 100%;
      background: var(--ls-accent);
    }
    .ok .fill {
      background: var(--ls-success);
    }
    .warning .fill {
      background: var(--ls-warning);
    }
    .error .fill {
      background: var(--ls-error);
    }
    .label {
      margin-block-start: var(--ls-space-1);
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-small);
      overflow-wrap: anywhere;
    }
  `}constructor(){super(),this.value=null,this.label=``,this.name=``,this.warnAt=90,this.errorAt=100,this.markAt=null}render(){if(this.value===null)return k`<div class="label">${this.label}</div>`;let e=Math.min(100,Math.max(0,this.value)),t=this.value>=this.errorAt?`error`:this.value>=this.warnAt?`warning`:`ok`,n=this.markAt===null?null:Math.min(100,Math.max(0,this.markAt)),r=n===null?j:k`<div
            class="mark"
            aria-hidden="true"
            style="inset-inline-start: ${n>=100?`calc(100% - 2px)`:`${n}%`}"
          ></div>`;return k`<div class="track"><div
        class="bar ${t}"
        role="meter"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label=${this.name===``?j:this.name}
        aria-valuenow=${e}
        aria-valuetext=${this.label}
      >
        <div class="fill" style="inline-size: ${e}%"></div>
      </div>${r}</div>
      ${this.label===``?j:k`<div class="label">${this.label}</div>`}`}}),H(`ls-segmented`,class extends R{static{this.properties={options:{attribute:!1},value:{type:String},label:{type:String},disabled:{type:Boolean},wrap:{type:Boolean,reflect:!0}}}static{this.styles=o`
    ${B}
    :host {
      display: block;
    }
    .group {
      display: flex;
      box-sizing: border-box;
      inline-size: 100%;
      border: 1px solid var(--ls-divider);
      border-radius: 18px;
      overflow: hidden;
    }
    button {
      box-sizing: border-box;
      flex: 1 1 0;
      min-block-size: 48px;
      min-inline-size: 0;
      padding-block: var(--ls-space-2);
      padding-inline: var(--ls-space-2);
      font: inherit;
      font-weight: 500;
      color: var(--ls-text);
      background: transparent;
      border: 0;
      border-radius: 0;
      cursor: pointer;
    }
    button[aria-checked="true"] {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
      color: var(--ls-accent);
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: -4px;
    }
    :host([wrap]) {
      container-type: inline-size;
    }
    @container (max-width: 479.98px) {
      :host([wrap]) .group {
        flex-wrap: wrap;
      }
      :host([wrap]) button {
        flex: 1 1 40%;
      }
      :host([wrap]) button:nth-child(n + 3) {
        border-block-start: 1px solid var(--ls-divider);
      }
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
  `}constructor(){super(),this._onKey=e=>{if(this.disabled||this.options.length===0)return;let t=[...this.shadowRoot?.querySelectorAll(`button`)??[]],n=t.indexOf(e.target);if(n===-1)return;let r=this.options.length-1,i=this._isRtl()?`ArrowLeft`:`ArrowRight`,a=this._isRtl()?`ArrowRight`:`ArrowLeft`,o;if(e.key===i||e.key===`ArrowDown`)o=n===r?0:n+1;else if(e.key===a||e.key===`ArrowUp`)o=n===0?r:n-1;else if(e.key===`Home`)o=0;else if(e.key===`End`)o=r;else return;e.preventDefault(),t[o]?.focus(),this._select(this.options[o].value)},this.options=[],this.value=``,this.label=``,this.disabled=!1,this.wrap=!1}render(){let e=this.options.findIndex(e=>e.value===this.value),t=e===-1?0:e;return k`<div class="group" role="radiogroup" aria-label=${this.label===``?j:this.label} @keydown=${this._onKey}>
      ${this.options.map((n,r)=>k`<button
          type="button"
          role="radio"
          part=${r===e?`segment selected`:`segment`}
          aria-checked=${r===e?`true`:`false`}
          tabindex=${r===t?0:-1}
          ?disabled=${this.disabled}
          @click=${()=>this._select(n.value)}
        >
          ${n.label}
        </button>`)}
    </div>`}focus(e){let t=[...this.shadowRoot?.querySelectorAll(`button`)??[]],n=this.options.findIndex(e=>e.value===this.value);t[n===-1?0:n]?.focus(e)}_select(e){this.disabled||V(this,`ls-segmented-change`,{value:e})}_isRtl(){return this.closest(`[dir]`)?.getAttribute(`dir`)===`rtl`||getComputedStyle(this).direction===`rtl`}}),H(`ls-switch`,class extends R{static{this.properties={checked:{type:Boolean},disabled:{type:Boolean},label:{type:String},accessibleLabel:{type:String},description:{type:String},errorText:{type:String},invalid:{type:Boolean}}}static{this.styles=o`
    ${B}
    :host {
      display: inline-flex;
      align-items: center;
      flex: none;
      block-size: 24px;
    }
    :host([described]) {
      display: inline-flex;
      flex-direction: column;
      align-items: flex-start;
      flex: 0 1 auto;
      block-size: auto;
      gap: 0;
    }
    :host([described]) button {
      margin-block: 0;
    }
    .description,
    .error {
      margin-block-start: 4px;
      font-size: var(--ls-font-small, 0.875rem);
      overflow-wrap: anywhere;
    }
    .description {
      color: var(--ls-text-secondary);
    }
    .error {
      display: flex;
      gap: 6px;
      color: var(--ls-error);
      font-weight: 600;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ls-space-3);
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      margin-block: -12px;
      padding: 0;
      font: inherit;
      color: var(--ls-text);
      background: transparent;
      border: 0;
      cursor: pointer;
      text-align: start;
    }
    #label {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .track {
      position: relative;
      flex: none;
      inline-size: 34px;
      block-size: 14px;
      border-radius: 7px;
      box-sizing: border-box;
      border: 0;
      background: color-mix(in srgb, var(--ls-text) 50%, var(--ls-surface));
      transition: background 0.15s;
    }
    .thumb {
      position: absolute;
      inset-block-start: -3px;
      inset-inline-start: -2px;
      inline-size: 20px;
      block-size: 20px;
      border-radius: 50%;
      background: var(--switch-unchecked-button-color, #fafafa);
      box-shadow:
        0 1px 2px rgba(0, 0, 0, 0.3),
        0 0 0 1px color-mix(in srgb, var(--ls-text) 50%, var(--ls-surface));
      transition: inset-inline-start 0.15s;
    }
    button[aria-checked="true"] .track {
      background: var(--switch-checked-track-color, color-mix(in srgb, var(--ls-accent) 50%, transparent));
    }
    button[aria-checked="true"] .thumb {
      background: var(--switch-checked-button-color, var(--ls-accent));
      inset-inline-start: 16px;
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: 2px;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    @media (prefers-reduced-motion: reduce) {
      .track,
      .thumb {
        transition: none;
      }
    }
  `}constructor(){super(),this._onClick=()=>{this.disabled||V(this,`ls-switch-change`,{checked:!this.checked})},this.checked=!1,this.disabled=!1,this.label=``,this.accessibleLabel=``,this.description=``,this.errorText=``,this.invalid=!1}updated(){this.toggleAttribute(`described`,this.description!==``||this.errorText!==``)}render(){let e=[this.description===``?``:`description`,this.errorText===``?``:`error`].filter(e=>e!==``);return k`<button
      type="button"
      role="switch"
      aria-invalid=${this.invalid||this.errorText!==``?`true`:j}
      aria-describedby=${e.length===0?j:e.join(` `)}
      aria-checked=${this.checked?`true`:`false`}
      aria-labelledby=${this.accessibleLabel===``&&this.label!==``?`label`:j}
      aria-label=${this.accessibleLabel===``?j:this.accessibleLabel}
      ?disabled=${this.disabled}
      @click=${this._onClick}
    >
      <span class="track" aria-hidden="true"><span class="thumb"></span></span>
      ${this.label===``?j:k`<span id="label">${this.label}</span>`}
    </button>
    ${this.description===``?j:k`<div id="description" class="description">${this.description}</div>`}
    ${this.errorText===``?j:k`<div id="error" class="error" role="alert"><span aria-hidden="true">⚠</span><span>${this.errorText}</span></div>`}`}focus(e){this.shadowRoot?.querySelector(`button`)?.focus(e)}});function dn(e,t){if(!Number.isFinite(e))return;let n=Math.round(e*60);return n>=1?t(`supply.runtime`,{hours:n>=60?t(`duration.hour`,{n:Math.round(e)}):t(`duration.min`,{n})}):t(`supply.runtime_none`)}function er(e,t){let n=e=>e===`automatic`?0:e===`pause_until_resumed`?2:1;return[...e.options].sort((e,t)=>n(e)-n(t)).map(e=>{if(e===`automatic`)return{value:e,label:t(`shedding.on`)};if(e===`pause_until_resumed`)return{value:e,label:t(`shedding.off`)};let n=G(e,`pause_`);return{value:e,label:n===void 0?e:t(`shedding.off_for`,{duration:U(n,t)})}})}H(`ls-shedding-card`,class extends R{static{this.properties={site:{attribute:!1},feed:{attribute:!1},t:{attribute:!1},lang:{type:String},now:{attribute:!1},error:{type:String},showPause:{type:Boolean},showGenerators:{type:Boolean}}}static{this.styles=[B,o`
      .head {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        min-inline-size: 0;
      }
      .head .titles {
        flex: 1 1 auto;
        min-inline-size: 0;
      }
      h2 {
        margin-block: 0;
        margin-inline: 0;
        font-size: 16px;
        font-weight: 700;
        overflow-wrap: anywhere;
      }
      .status {
        margin-block-start: 4px;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
      .stack {
        margin-block-start: var(--ls-space-3);
        display: grid;
        gap: var(--ls-space-3);
        min-inline-size: 0;
      }
      .line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
        color: var(--ls-text-secondary);
        overflow-wrap: anywhere;
      }
      .line.limit-missing {
        font-size: var(--ls-font-small);
      }
      .line.strong {
        color: var(--ls-text);
        font-weight: 600;
      }
    `]}constructor(){super(),this.t=e=>e,this.lang=`en`,this.now=new Date,this.showPause=!0,this.showGenerators=!0}_choose(e,t){V(this,`ls-select-option`,{entityId:e.entityId,option:t})}_status(e){let t=this.t,n=[e.supplyText===``?t(`shedding.supply_unknown`):t(`shedding.status_supply`,{supply:e.supplyText})],r=e.tiers.filter(e=>e.state===`switched_off`).length;return r>0&&n.push(t(`shedding.tiers_off`,{n:r})),k`<div class="status">${n.join(` · `)}</div>`}_meter(){let e=this.feed;if(e===void 0)return j;if(e.limit_missing===`battery`)return k`<div class="line limit-missing"><span>${this.t(`shedding.limit_missing_battery`)}</span></div>`;let t=e.limit_pct,n=t===null?null:e.limit_mark_pct;return k`<ls-meter
      .value=${t}
      .markAt=${n}
      .warnAt=${n??80}
      .errorAt=${100.0001}
      .label=${t===null?this.t(`shedding.limit_unknown`):this.t(`shedding.limit_pct`,{pct:t})}
      .name=${this.t(`shedding.meter_name`)}
    ></ls-meter>`}_pausedLine(e){if(e.current===`automatic`)return j;let t=this.t,n=this.feed?.paused_until,r=n==null?``:W(n,this.lang),i=r===``?e.current===`pause_until_resumed`||this.feed?.pause_open_ended===!0?t(`shedding.paused_open`):t(`shedding.paused`):t(`shedding.paused_until`,{time:r});return k`<div class="line strong">${z(`mdi:pause`)}<span>${i}</span></div>`}render(){let e=this.site;if(e===void 0)return j;let t=this.t,n=e.pause!==void 0&&e.pause.available&&e.pause.options.length>0?e.pause:void 0,r=this.showPause?n:void 0,i=this.showPause&&e.pause!==void 0&&n===void 0,a=e.batteryRuntimeH===void 0?void 0:dn(e.batteryRuntimeH,t),o=this.showGenerators?e.generators.filter(e=>e.mayStart):[];return k`<ls-card>
      <div class="head">
        <div class="titles"><h2>${t(`shedding.title`)}</h2>${this._status(e)}</div>
        ${r===void 0?j:k`<ls-switch
                .checked=${r.current===`automatic`}
                .label=${``}
                .accessibleLabel=${t(`shedding.title`)}
                @ls-switch-change=${e=>this._choose(r,e.detail.checked?`automatic`:`pause_until_resumed`)}
              ></ls-switch>`}
      </div>
      <div class="stack">
        ${e.monitorOnly?k`<div class="line" role="status">${z(`mdi:information-outline`)}<span>${t(`supply.monitor_only`)}</span></div>`:j}
        ${this._meter()}
        ${a===void 0?j:k`<div class="line">${z(`mdi:battery`)}<span>${a}</span></div>`}
        ${r===void 0?j:k`<ls-segmented
                  .options=${er(r,t)}
                  .value=${r.current}
                  .label=${t(`shedding.mode`)}
                  @ls-segmented-change=${e=>this._choose(r,e.detail.value)}
                ></ls-segmented>
                ${this._pausedLine(r)}`}
        ${i?k`<div class="line pause-unavailable">${z(`mdi:pause-circle-outline`)}<span>${t(`shedding.pause_unavailable`)}</span></div>`:j}
        ${this.error===void 0?j:k`<ls-alert tone="error" text=${this.error===``?t(`common.error_generic`):t(`common.error`,{message:this.error})}></ls-alert>`}
        ${o.map(e=>k`<ls-generator-controls .generator=${e} .t=${t}></ls-generator-controls>`)}
      </div>
    </ls-card>`}});var tr=`load_shedder`,nr=[`on`,`shed`,`restoring`,`override`,`locked_out`,`unmanaged`,`undetermined`],rr=[`on`,`switched_off`,`overload_only`],ir=new Set([`unavailable`,`unknown`]);function ar(e){let t=new Map;for(let n of Object.values(e.entities??{})){if(n.platform!==tr||!n.device_id||!n.translation_key)continue;let e=t.get(n.device_id)??new Map;e.set(n.translation_key,n.entity_id),t.set(n.device_id,e)}return t}function K(e,t){return t===void 0?void 0:e.states?.[t]}function q(e){return e===void 0||ir.has(e.state)?void 0:e.state}function J(e){return typeof e==`string`?e:``}function or(e){return typeof e==`string`&&!Number.isNaN(Date.parse(e))?e:void 0}function Y(e){if(typeof e==`number`)return Number.isFinite(e)?e:void 0;if(typeof e!=`string`||e.trim()===``)return;let t=Number(e);return Number.isFinite(t)?t:void 0}function X(e){let t=e.identifiers;if(Array.isArray(t)){for(let e of t)if(Array.isArray(e)&&e.length===2&&e[0]===tr&&typeof e[1]==`string`)return e[1]}}function Z(e){return e.name_by_user||e.name||e.id}function sr(e,t){if(t===void 0)return;let n=K(e,t),r=n?.attributes?.options;return{entityId:t,options:Array.isArray(r)?r.filter(e=>typeof e==`string`):[],current:q(n)??``,available:q(n)!==void 0}}function cr(e,t,n){let r=n.get(`status`)??``,i=K(e,r),a=q(i),o=a!==void 0,s=i?.attributes??{},c=o?nr.includes(a)?a:`undetermined`:`unavailable`,l={deviceId:t.id,name:Z(t),statusEntityId:r,state:c,available:o,reasonText:o?J(s.reason_text):``,turnOnRequested:o&&s.turn_on_requested===!0,tierName:J(s.tier),tierLevel:Y(s.tier_level)??0},u=X(t);u!==void 0&&(l.subentryId=u);let d=o?or(s.eta):void 0;d!==void 0&&(l.etaIso=d);let f=o?or(s.override_until):void 0;f!==void 0&&(l.overrideUntilIso=f);let p=sr(e,n.get(`override`));return p!==void 0&&(l.override=p),l}function lr(e,t,n){let r=n.get(`generator_state`)??``,i=K(e,r);return{deviceId:t.id,name:Z(t),stateEntityId:r,state:q(i)??`unavailable`,mayStart:i?.attributes?.household_may_start===!0&&q(i)!==void 0}}var Q=new WeakSet;function ur(e,t,n){let r=n.get(`tier_shedding`)??``,i=K(e,r),a=q(i),o=i?.attributes??{},s=o.tier_state,c={deviceId:t.id,name:Z(t),level:Y(o.tier_level)??0,switchEntityId:r,enabled:a===`on`,available:a!==void 0,state:a!==void 0&&typeof s==`string`&&rr.includes(s)?s:`unknown`},l=o.disabled_by;typeof l==`string`&&l!==``&&(c.disabledBy=l);let u=o.disabled_since;typeof u==`string`&&u!==``&&(c.disabledSince=u),Y(o.tier_level)===void 0&&Q.add(c);let d=X(t);return d!==void 0&&(c.subentryId=d),c}function dr(e,t,n){let r=n.get(`supply_source`),i=K(e,r),a={deviceId:t.id,name:Z(t),supplyText:q(i)??``,monitorOnly:i?.attributes?.monitor_only===!0,loads:[],generators:[],tiers:[]},o=X(t);o!==void 0&&(a.entryId=o),r!==void 0&&(a.supplyEntityId=r);let s=Y(q(K(e,n.get(`battery_runtime`))));s!==void 0&&(a.batteryRuntimeH=s);let c=sr(e,n.get(`pause`));return c!==void 0&&(a.pause=c),a}function ei(e){let t=new Set(e.tiers.map(e=>e.level));for(let n of e.loads)n.tierLevel<=0||t.has(n.tierLevel)||(t.add(n.tierLevel),e.tiers.push({deviceId:`tier-level-${n.tierLevel}`,name:n.tierName,level:n.tierLevel,switchEntityId:``,enabled:!1,available:!1,state:`unknown`}))}function ti(e){let t=ar(e),n=e.devices??{},r=new Map;for(let[i,a]of t){let t=n[i];t!==void 0&&a.has(`supply_source`)&&r.set(i,dr(e,t,a))}for(let[i,a]of t){let t=n[i],o=t?.via_device_id?r.get(t.via_device_id):void 0;t!==void 0&&o!==void 0&&(a.has(`status`)&&o.loads.push(cr(e,t,a)),a.has(`generator_state`)&&o.generators.push(lr(e,t,a)),a.has(`tier_shedding`)&&o.tiers.push(ur(e,t,a)))}let i=(e,t)=>e.name.localeCompare(t.name);for(let e of r.values())ei(e),e.loads.sort((e,t)=>Number(!e.available)-Number(!t.available)||e.tierLevel-t.tierLevel||i(e,t)),e.generators.sort(i),e.tiers.sort((e,t)=>Number(Q.has(e))-Number(Q.has(t))||e.level-t.level||i(e,t));return[...r.values()].sort(i)}function ni(e,t,n){return n===void 0?e.filter(e=>e.tierLevel===t.level):n.load_ids.map(t=>e.find(e=>e.subentryId===t)).filter(e=>e!==void 0)}function ri(e,t,n){return t===void 0||n===void 0?[]:n.load_ids.filter(e=>t.loads.some(t=>t.id===e&&!t.override_allowed)).map(t=>e.find(e=>e.subentryId===t)?.name).filter(e=>e!==void 0)}H(`ls-empty-state`,class extends R{static{this.properties={variant:{type:String},icon:{type:String},heading:{type:String},text:{type:String},actionLabel:{type:String},actionVariant:{type:String}}}static{this.styles=o`
    ${B}
    :host {
      display: block;
    }
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ls-space-2);
      padding-block: var(--ls-space-6);
      padding-inline: var(--ls-space-4);
      text-align: center;
    }
    .empty .ls-icon {
      color: var(--disabled-text-color, #9e9e9e);
      --mdc-icon-size: 48px;
      font-size: 48px;
    }
    h3 {
      margin: 0;
      font-size: var(--ls-font-heading);
      font-weight: 500;
    }
    ls-button {
      margin-block-start: 10px;
    }
    p {
      margin: 0;
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-body);
    }
  `}constructor(){super(),this.variant=`nothing-yet`,this.heading=``,this.text=``,this.actionVariant=`outlined`}render(){let e=this.icon!==void 0&&this.icon!==``,t=this.actionLabel!==void 0&&this.actionLabel!==``;return k`<div class="empty ${this.variant}">
      ${e?z(this.icon):j}
      <h3>${this.heading}</h3>
      <p>${this.text}</p>
      ${t?k`<ls-button
              .variant=${this.actionVariant}
              .label=${this.actionLabel}
              @click=${()=>V(this,`ls-empty-action`,{})}
            ></ls-button>`:j}
    </div>`}});var ii={on:`mdi:power-plug`,shed:`mdi:power-plug-off`,restoring:`mdi:clock-outline`,override:`mdi:check-circle`,locked_out:`mdi:lock`,unmanaged:`mdi:information-outline`,undetermined:`mdi:help-circle`,unavailable:`mdi:alert-circle-outline`},ai={on:`ok`,shed:`warning`,restoring:`neutral`,override:`ok`,locked_out:`error`,unmanaged:`neutral`,undetermined:`neutral`,unavailable:`neutral`};H(`ls-load-row`,class extends R{static{this.properties={load:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[B,o`
      :host {
        display: block;
      }
      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        column-gap: var(--ls-space-2, 8px);
        row-gap: 4px;
        min-inline-size: 0;
      }
      .name {
        flex: 1 1 8ch;
        min-inline-size: 0;
        overflow-wrap: anywhere;
        font-size: 14px;
        font-weight: 600;
      }
      .note {
        margin-block-start: 2px;
        font-size: 12.5px;
      }
      .note.ls-state {
        display: flex;
        font-weight: 400;
        color: var(--ls-text-secondary);
      }
      .note .ls-icon {
        --mdc-icon-size: 16px;
        flex: none;
        font-size: 16px;
        margin-inline-end: 4px;
      }
      .note:empty {
        margin: 0;
      }
    `]}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`}options(e){let t=e.override;return!e.available||t===void 0||!t.available?[]:t.options}turnOnOption(e,t,n){if(!(e.state!==`shed`||n||e.override?.current===`keep_off`))return t.filter(e=>G(e,`keep_on_`)!==void 0).sort((e,t)=>(G(e,`keep_on_`)??0)-(G(t,`keep_on_`)??0))[0]}select(e,t){V(this,`ls-select-option`,{entityId:e.override?.entityId??``,option:t})}overrideUnavailable(e){return e.available&&e.override!==void 0&&!e.override.available}action(e,t,n){let r=this.t;if(!n&&t===void 0)return j;let i=n?``:U(G(t??``,`keep_on_`)??0,r),a=n?r(`load.cancel`):`${r(`load.turn_on_now`)} · ${i}`,o=n?r(`load.cancel_named`,{name:e.name}):r(`load.turn_on_now_named`,{name:e.name,duration:i}),s=n?`automatic`:t??`automatic`;return k`<button type="button" aria-label=${o} @click=${()=>this.select(e,s)}>${a}</button>`}notes(e,t,n,r){let i=this.t;return t?k`<div class="note ls-state" aria-live="polite">
        ${n?k`${z(`mdi:timer-sand`)}<span>${i(`load.requested`)}</span>`:j}
      </div>`:e.state===`override`&&!r&&e.overrideUntilIso!==void 0?k`<div class="note ls-secondary">
        ${i(`load.kept_on_until`,{time:W(e.overrideUntilIso,this.lang)})}
      </div>`:this.overrideUnavailable(e)?k`<div class="note ls-secondary">${i(`load.override_unavailable`)}</div>`:j}render(){let e=this.load;if(e===void 0)return j;let t=this.t,n=this.options(e),r=n.length>0,i=r&&e.turnOnRequested&&(e.state===`shed`||e.state===`restoring`),a=r?this.turnOnOption(e,n,i):void 0,o=r&&e.state===`override`&&e.override?.current.startsWith(`keep_on_`)===!0,s=e.state===`override`&&e.override?.current===`keep_off`,c=s?`load.state_kept_off`:e.state===`override`?`load.state_kept_on`:`state.${e.state}`;return k`
      <div class="head">
        <span class="name">${e.name}</span>
        <ls-status-pill
          tone=${s?`neutral`:ai[e.state]??`neutral`}
          icon=${s?`mdi:power-plug-off-outline`:ii[e.state]??`mdi:help-circle`}
          label=${t(c)}
        ></ls-status-pill>
        ${this.action(e,a,i||o)}
      </div>
      ${this.notes(e,i||a!==void 0,i,s)}
    `}});var oi={on:`ok`,switched_off:`warning`,overload_only:`neutral`,unknown:`neutral`};H(`ls-tier-row`,class extends R{static{this.properties={tier:{attribute:!1},feedTier:{attribute:!1},loads:{attribute:!1},refusing:{attribute:!1},t:{attribute:!1},lang:{type:String},now:{attribute:!1},_open:{state:!0}}}static{this.styles=[B,o`
      :host {
        display: block;
        position: relative;
        container-type: inline-size;
        padding-block: var(--ls-space-2);
        border-block-start: 1px solid var(--ls-divider);
      }
      :host(:first-of-type) {
        border-block-start: 0;
      }
      .top {
        display: grid;
        grid-template-columns: 22px minmax(min-content, 1fr) minmax(0, auto) auto;
        grid-template-areas:
          "lvl name pill switch"
          ". band band band";
        align-items: center;
        column-gap: 10px;
        min-inline-size: 0;
      }
      .lvl {
        grid-area: lvl;
        box-sizing: border-box;
        inline-size: 22px;
        block-size: 22px;
        border-radius: 50%;
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
        font-size: 12px;
        font-weight: 600;
        line-height: 22px;
        text-align: center;
      }
      .sr-only {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .name {
        grid-area: name;
        font-weight: 600;
        overflow-wrap: break-word;
        max-inline-size: 12ch;
      }
      .band,
      .line,
      button.devices {
        font-size: 12.5px;
        line-height: 1.45;
      }
      .band {
        grid-area: band;
        margin-block: 4px 0;
        overflow-wrap: anywhere;
      }
      ls-status-pill {
        grid-area: pill;
      }
      ls-switch {
        grid-area: switch;
        justify-self: end;
      }
      .line {
        margin-block-start: 4px;
        padding-inline-start: 32px;
        color: var(--ls-text-secondary);
        overflow-wrap: anywhere;
      }
      button.devices {
        display: flex;
        align-items: flex-start;
        box-sizing: border-box;
        min-block-size: 48px;
        /* One line: 22 + 18 + 8 = 48; the text sits 4 px below the line above. */
        margin-block: -18px -6px;
        padding-block: 22px 8px;
        /* Leaves the switch's column free, so the two 48 px targets never overlap. */
        margin-inline-end: 48px;
        padding-inline: 32px 0;
        border: 0;
        background: none;
        color: var(--ls-text-secondary);
        font: inherit;
        font-size: 12.5px;
        line-height: 1.45;
        text-align: start;
        cursor: pointer;
        overflow-wrap: anywhere;
      }
      button.devices:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: -2px;
      }
      .loads {
        margin-block-start: var(--ls-space-2);
        padding-inline-start: 32px;
        display: grid;
        gap: var(--ls-space-2);
      }
      @container (min-width: 520px) {
        .top {
          grid-template-columns: 22px auto minmax(0, 1fr) auto auto;
          grid-template-areas: "lvl name band pill switch";
        }
        .band {
          margin-block: 0;
          color: var(--ls-text-secondary);
        }
        .name {
          max-inline-size: none;
        }
        .band::before {
          content: "· ";
        }
      }
    `]}constructor(){super(),this.loads=[],this.refusing=[],this.t=e=>e,this.lang=`en`,this.now=new Date,this._open=!1}render(){let e=this.tier;if(e===void 0)return j;let t=this.t,n=this.feedTier,r=e.switchEntityId!==``,i=r?e.state:n?.state,a=i===`switched_off`?sn(n?.eta??void 0,this.now,t):``,o=i===`switched_off`?n?.reason_text??``:``,s=this.loads.map(e=>e.name).join(` · `),c=`loads-${e.deviceId}`,l=r&&!e.enabled&&e.disabledSince!==void 0?W(e.disabledSince,this.lang):``,u=l===``?``:e.disabledBy===void 0?t(`tiers.turned_off_at`,{time:l}):t(`tiers.turned_off_by`,{name:e.disabledBy,time:l}),d=n?.band_text??``;return k`
      <div class="top">
        <span class="lvl" aria-hidden="true">${e.level}</span>
        <span class="sr-only">${t(`tiers.level`,{level:e.level})}</span>
        <span class="name">${e.name}</span>
        ${d===``?j:k`<span class="band">${d}</span>`}
        ${i===void 0||!(i in oi)?j:k`<ls-status-pill tone=${oi[i]} label=${t(`tiers.state.${i}`)}></ls-status-pill>`}
        ${r?k`<ls-switch
                .checked=${e.enabled}
                .disabled=${!e.available}
                .label=${``}
                .accessibleLabel=${t(`tiers.switch`,{name:e.name})}
                @ls-switch-change=${t=>V(this,`ls-switch-toggle`,{entityId:e.switchEntityId,on:t.detail.checked})}
              ></ls-switch>`:j}
      </div>
      ${o===``?j:k`<div class="line">${o}</div>`}
      ${a===``?j:k`<div class="line">${t(`tiers.back`,{eta:a})}</div>`}
      ${u===``?j:k`<div class="line">${u}</div>`}
      ${r&&!e.enabled&&this.refusing.length>0?k`<div class="line">${t(`tiers.refuses`,{names:this.refusing.join(`, `)})}</div>`:j}
      ${s===``?j:k`<button
              type="button"
              class="devices"
              aria-expanded=${this._open?`true`:`false`}
              aria-controls=${c}
              aria-label=${`${t(`tiers.devices`,{name:e.name})}: ${s}`}
              @click=${()=>this._open=!this._open}
            >
              ${s}
            </button>`}
      ${this._open?k`<div class="loads" id=${c}>
              ${this.loads.map(e=>k`<ls-load-row .load=${e} .now=${this.now} .t=${t} .lang=${this.lang}></ls-load-row>`)}
            </div>`:k`<div id=${c} hidden></div>`}
    `}}),H(`ls-tiers-card`,class extends R{static{this.properties={site:{attribute:!1},feed:{attribute:!1},t:{attribute:!1},lang:{type:String},now:{attribute:!1},isAdmin:{type:Boolean}}}static{this.styles=[B]}constructor(){super(),this.t=e=>e,this.lang=`en`,this.now=new Date,this.isAdmin=!1}render(){let e=this.site;if(e===void 0)return j;let t=this.t;if(e.tiers.length===0)return k`<ls-card heading=${t(`tiers.title`)}>
        <ls-empty-state
          variant="nothing-yet"
          icon="mdi:layers-outline"
          heading=${t(`tiers.empty_heading`)}
          text=${this.isAdmin?t(`tiers.empty_text_admin`):t(`tiers.empty_text`)}
          actionLabel=${this.isAdmin?t(`tiers.open_admin`):``}
          @ls-empty-action=${()=>V(this,`ls-open-admin`,{})}
        ></ls-empty-state>
      </ls-card>`;let n=e.tiers.map(e=>e.level).filter(e=>e>0),r=n.length===0?``:`${t(`tiers.order`,{level:Math.min(...n)})}`;return k`<ls-card heading=${t(`tiers.title`)} .headingNote=${r}>
      ${e.tiers.map(n=>{let r=this.feed?.tiers.find(e=>e.id===n.subentryId)??(n.switchEntityId===``?this.feed?.tiers.find(e=>e.level===n.level):void 0);return k`<ls-tier-row
          .tier=${n}
          .feedTier=${r}
          .loads=${ni(e.loads,n,r)}
          .refusing=${ri(e.loads,this.feed,r)}
          .t=${t}
          .lang=${this.lang}
          .now=${this.now}
        ></ls-tier-row>`})}
    </ls-card>`}});var si={en:{"common.not_set_up":`Load Shedder is not set up`,"common.site_missing":`The selected site was not found`,"common.several_sites":`Several sites found. Showing the first; choose one in the card settings.`,"common.showing_site":`Showing {name}.`,"common.error":`The action failed: {message}`,"common.error_generic":`The action failed`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Supply`,"supply.runtime":`about {hours} left`,"supply.runtime_none":`less than a minute left`,"supply.monitor_only":`Monitor only: nothing is switched`,"shedding.title":`Load shedding`,"shedding.mode":`Load shedding mode`,"shedding.on":`On`,"shedding.off":`Off`,"shedding.off_for":`Off {duration}`,"shedding.tiers_off":`Tiers switched off: {n}`,"shedding.status_supply":`On {supply}`,"shedding.supply_unknown":`Supply unavailable`,"shedding.limit_pct":`{pct} % of the limit`,"shedding.limit_unknown":`Limit unknown`,"shedding.limit_missing_battery":`The battery's limit isn't known`,"shedding.meter_name":`Supply load`,"shedding.paused_until":`Paused until {time}`,"shedding.paused_open":`Paused until turned back on`,"shedding.paused":`Paused`,"shedding.pause_unavailable":`Pausing isn't available right now`,"tiers.title":`Tiers`,"tiers.level":`Tier {level}`,"tiers.state.on":`On`,"tiers.state.switched_off":`Switched off`,"tiers.state.overload_only":`Only on overload`,"tiers.state.unknown":`Unknown`,"tiers.back":`Back on in about {eta}`,"tiers.order":`· switched off from {level} up`,"tiers.turned_off_by":`Turned off by {name} at {time}`,"tiers.turned_off_at":`Turned off at {time}`,"tiers.devices":`Devices in {name}`,"tiers.switch":`Switch off on low battery: {name}`,"tiers.refuses":`Still switched off when needed: {names}`,"tiers.empty_heading":`Load Shedder isn't set up yet`,"tiers.empty_text":`Ask whoever manages Home Assistant to set it up.`,"tiers.empty_text_admin":`Add your power sources, tiers and loads in the admin panel.`,"tiers.open_admin":`Open the admin panel`,"state.on":`On`,"state.shed":`Shed`,"state.restoring":`Restoring`,"state.override":`Override`,"state.locked_out":`Locked out`,"state.unmanaged":`Unmanaged`,"state.undetermined":`Undetermined`,"state.unavailable":`Unavailable`,"load.turn_on_now":`Turn on now`,"load.turn_on_now_named":`Turn on now · {duration}, {name}`,"load.requested":`Requested…`,"load.state_kept_on":`Kept on`,"load.state_kept_off":`Kept off`,"load.cancel":`Cancel`,"load.cancel_named":`Cancel: {name} back to automatic`,"load.kept_on_until":`Kept on until {time}`,"load.override_unavailable":`Override unavailable`,"override.automatic":`Automatic`,"override.keep_on":`Keep on {duration}`,"override.keep_off":`Keep off`,"generator.start":`Start generator`,"generator.stop":`Stop generator`,"generator.state.idle":`Idle`,"generator.state.start_requested":`Start requested`,"generator.state.starting":`Starting`,"generator.state.running":`Running`,"generator.state.cooldown":`Cooling down`,"generator.state.failed":`Failed`,"generator.state.unavailable":`Unavailable`,"banner.connection_lost":`Connection lost`,"banner.reload_needed":`The integration was updated. Reload this page.`,"banner.reload":`Reload`,"panel.site":`Site`,"panel.admin":`Admin`,"panel.title_site":`Load Shedder · {site}`,"panel.menu":`Menu`,"panel.connecting":`Connecting to live updates…`,"card.site":`Site`,"card.title":`Title`,"card.show_generators":`Show generators`,"card.show_pause":`Show pause control`,"card.show_tiers":`Show tiers`,"admin.site":`Site`,"admin.sites_empty":`No sites are set up`,"admin.not_admin":`This panel is for administrators only`,"admin.title":`Load Shedder`,"admin.nav.overview":`Overview`,"admin.nav.activity":`Activity`,"admin.nav.back":`Back`,"admin.nav.set_up":`Set up`,"admin.section.sources.intro":`Where the house gets its power, and the inputs sources share.`,"admin.section.tiers.intro":`Groups of devices that are switched off together, in order.`,"admin.section.loads.intro":`The devices Load Shedder switches, by tier.`,"admin.section.options.intro":`Settings for the whole site.`,"admin.menu.more":`More actions`,"admin.menu.export":`Export settings`,"admin.menu.release_all":`Release all switched-off devices`,"admin.check.supply":`Supply`,"admin.check.tier":`Tier`,"admin.check.guard":`Overload guard`,"admin.check.restore":`Restore`,"admin.check.lockout":`Lockout`,"admin.check.override":`Override`,"admin.check.release":`Release`,"admin.check.monitor_only":`Monitor only`,"admin.result.ok":`OK`,"admin.result.blocks":`Blocks`,"admin.result.info":`Note`,"admin.why.title":`Why now`,"admin.why.eta":`Expected {time}`,"admin.source.title":`Sources`,"admin.source.starting":`Starting`,"admin.action.release_all":`Release all`,"admin.action.cancel_release":`Cancel release`,"admin.action.monitor_only_on":`Monitor only on`,"admin.action.monitor_only_off":`Monitor only off`,"admin.action.clear_lockout":`Clear lockout`,"admin.action.clear_failed_start":`Clear failed start`,"admin.action.confirm":`Confirm`,"admin.action.cancel":`Cancel`,"admin.confirm.release_all":`Release all shed loads? They are restored one after another, and the supply may become overloaded.`,"admin.confirm.monitor_only_on":`Turn monitor only on? Nothing is switched until you turn it off.`,"admin.confirm.monitor_only_off":`Turn monitor only off? Loads are switched again.`,"admin.banner.removed":`This site was removed. Choose another site.`,"admin.banner.site_not_loaded":`The requested site is not loaded. Showing the first site instead.`,"admin.banner.render_error":`This view could not be drawn. Use the load_shedder.* actions in Developer tools instead.`,"admin.empty.sources":`No sources`,"admin.empty.tiers":`No tiers`,"admin.empty.checks":`No checks`,"admin.trace.filter.all":`All`,"admin.trace.filter.applied":`Done`,"admin.trace.filter.would":`Would do`,"admin.trace.filter.refused":`Refused`,"admin.trace.filter.failed":`Failed`,"admin.export.title":`Export configuration`,"admin.export.failed":`The export failed: {message}`,"admin.supply.candidates":`Candidates: {names}`,"admin.supply.evidence":`Evidence: {text}`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.over_target":`Over target`,"admin.source.over_cap":`Over the active limit`,"admin.tier.level":`Level {level}`,"admin.load.tier_missing":`Tier missing`,"admin.load.why_toggle":`Why now: {name}`,"admin.trace.filter_target":`Device or source`,"admin.trace.filter_outcome":`Outcome`,"admin.trace.target_removed":`Removed device or source`,"admin.trace.show_forget":`Show internal entries`,"admin.trace.action.shed":`{target} switched off`,"admin.trace.action.restore":`{target} turned back on`,"admin.trace.action.gen_start":`{target} started`,"admin.trace.action.gen_stop":`{target} stopped`,"admin.trace.action.forget":`{target}: state forgotten`,"admin.trace.action.tier_off":`{target}: load shedding turned off`,"admin.trace.action.tier_on":`{target}: load shedding turned back on`,"admin.trace.action.floor_reset":`{target}: battery floor reset`,"admin.section.activity.intro":`What Load Shedder did, and why. Newest first.`,"admin.trace.day.today":`Today`,"admin.trace.day.yesterday":`Yesterday`,"admin.trace.empty.nothing.title":`No activity yet`,"admin.trace.empty.nothing.text":`Decisions show here once Load Shedder acts or would act. Monitor only records what it would have done.`,"admin.trace.empty.none.title":`Nothing matches these filters`,"admin.trace.empty.none.text":`Change the filters to see more of what Load Shedder did.`,"admin.trace.show_all":`Show all`,"admin.confirm.title":`Please confirm`,"admin.sites_loading":`Loading sites…`,"admin.field.not_a_number":`Enter a number.`,"admin.field.not_a_time":`Enter a time such as 22:00.`,"admin.field.remove_value":`Remove {value}`,"admin.field.add_value":`Add`,"admin.field.none":`Not set`,"admin.field.choose":`Choose one`,"admin.picker.search":`Search by name or entity ID`,"admin.picker.choose":`Choose a sensor`,"admin.picker.no_match":`No matching entity.`,"admin.picker.narrow":`Type to narrow the list`,"admin.picker.used_by":`Used by {name}`,"admin.picker.missing":`Missing`,"admin.picker.remove":`Remove {name}`,"admin.picker.add":`+ Add`,"admin.picker.add_sensor":`+ Add sensor`,"admin.live.unavailable":`Unavailable`,"admin.error.action_required":`Choose what to do when this load is shed.`,"admin.error.allowed_sources_required":`Choose at least one source.`,"admin.error.band_hysteresis":`Restore above must be higher than shed below.`,"admin.error.band_incomplete":`Enter both values or neither.`,"admin.error.battery_exists":`The site already has a battery.`,"admin.error.battery_level_required":`Choose either a state-of-charge sensor or a voltage sensor.`,"admin.error.cap_required":`Enter a maximum current or a maximum power.`,"admin.error.entity_in_use":`Another load already manages this entity.`,"admin.error.evidence_required":`Choose at least one sensor that shows whether power is there: a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.hold_needs_switch":`Hold mode needs a switch or toggle helper output. Choose one, or switch to pulse.`,"admin.error.house_load_entity_required":`Choose the house load sensor.`,"admin.error.invalid_duration":`Enter whole minutes greater than 0.`,"admin.error.invalid_format":`This value is not valid.`,"admin.error.invalid_position_map":`Map each state to one of the members.`,"admin.error.invalid_state_map":`Use only connected, running, starting or off as values, in a list of state: value pairs.`,"admin.error.level_in_use":`Another tier already has this level.`,"admin.error.member_in_other_group":`A source can be in only one group.`,"admin.error.members_required":`Choose at least two sources.`,"admin.error.min_v_above_nominal":`The lowest voltage must not be above the nominal voltage.`,"admin.error.name_required":`Enter a name.`,"admin.error.not_power_sensor":`Choose a sensor that reports power in W, kW or MW.`,"admin.error.out_of_range":`Outside the allowed range.`,"admin.error.out_of_range_between":`Enter a value from {min} to {max}{unit}.`,"admin.error.out_of_range_min":`Enter a value of at least {min}{unit}.`,"admin.error.preferred_required":`Choose the preferred source from the members.`,"admin.error.preset_needs_percent":`Presets are in percent. Enter the voltages yourself for a battery measured in volts.`,"admin.error.rated_required":`Enter the rated power, above 0 W.`,"admin.error.role_taken":`This sensor does the same job as another chosen sensor. Choose one sensor for each job.`,"admin.error.sensor_unusable":`This sensor cannot be used here. Choose a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.threshold_required":`A voltage sensor needs a threshold.`,"admin.error.tier_missing":`This tier no longer exists.`,"admin.error.tolerant_incomplete":`A tolerant cap needs both the allowed overload and how long it is allowed.`,"admin.error.value_required":`Choose a value.`,"admin.error.unknown":`Problem: {code}`,"admin.settings.advanced":`Advanced`,"admin.settings.topic.options.house_load":`House load`,"admin.settings.topic.options.limits":`Limits`,"admin.settings.topic.options.choices":`Choices people get`,"admin.settings.topic.options.notifications":`Notifications`,"admin.settings.topic.options.advanced":`Advanced`,"admin.settings.topic.tier.tier":`Tier`,"admin.settings.topic.tier.advanced":`Advanced`,"admin.settings.topic.load.target":`Device`,"admin.settings.topic.load.action":`When it is switched off`,"admin.settings.topic.load.power":`Power`,"admin.settings.topic.load.advanced":`Advanced`,"admin.field.options.margin_w":`Safety margin`,"admin.field.options.nominal_v":`Mains voltage`,"admin.field.options.battery_floor_pct":`Battery floor`,"admin.field.options.notify_targets":`Send alerts to`,"admin.field.options.override_durations_min":`Keep on for`,"admin.field.options.pause_durations_min":`Pause for`,"admin.field.options.house_load.mode":`How Load Shedder knows it`,"admin.field.options.house_load.entity_id":`House power sensor`,"admin.field.options.restore_gap_s":`Gap between turning devices back on`,"admin.field.options.settle_s":`Wait for readings to settle`,"admin.field.options.slow_sensor_warn_s":`Warn when a sensor is slower than`,"admin.field.options.notify_rate_limit_s":`At most one of each kind every`,"admin.field.tier.name":`Name`,"admin.field.tier.allowed_sources":`Runs on`,"admin.field.tier.preset":`Preset`,"admin.field.tier.shed_below":`Switch off below`,"admin.field.tier.restore_above":`Back on above`,"admin.field.tier.band_applies_on":`Counts while supplied by`,"admin.field.tier.permission_entity":`Only while this is on`,"admin.field.tier.surplus_min_w":`Minimum solar surplus`,"admin.field.tier.stale_policy":`When readings are too old`,"admin.field.load.name":`Name`,"admin.field.load.entity_id":`Device to switch`,"admin.field.load.tier_id":`Tier`,"admin.field.load.order":`Switch-off order in its tier`,"admin.field.load.action":`What Load Shedder does`,"admin.field.load.power_entity":`Power sensor`,"admin.field.load.current_entity":`Current sensor`,"admin.field.load.rated_w":`Rated power`,"admin.field.load.surge_factor":`Start-up surge`,"admin.field.load.min_on_s":`Stays on at least`,"admin.field.load.min_off_s":`Stays off at least`,"admin.field.load.related_entities":`Related entities`,"admin.field.load.override_allowed":`People may keep it on or off by hand`,"admin.field.choice.house_load_mode.none":`Not used`,"admin.field.choice.house_load_mode.measured":`Measured by a sensor`,"admin.field.choice.house_load_mode.derived":`Derived from the supply`,"admin.field.choice.house_load_mode.sum_of_loads":`Sum of the managed loads`,"admin.field.choice.stale_policy.hold":`Keep devices as they are`,"admin.field.choice.stale_policy.shed":`Switch devices off`,"admin.field.choice.tier_preset.none":`No preset`,"admin.field.choice.tier_preset.conservative":`Conservative (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Balanced (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Aggressive (45 / 60)`,"admin.field.choice.tier_preset.custom":`Custom`,"admin.field.choice.shed_action.turn_off":`Turn off`,"admin.field.choice.shed_action.set_hvac_mode":`Set the HVAC mode`,"admin.field.choice.shed_action.set_preset":`Set the preset`,"admin.field.choice.shed_action.set_temperature":`Set the temperature`,"admin.field.choice.shed_action.set_operation_mode":`Set the operation mode`,"admin.field.choice.shed_action.set_water_temperature":`Set the water temperature`,"admin.field.choice.shed_action.set_number":`Set the number`,"admin.field.choice.shed_action.set_option":`Select an option`,"admin.settings.allow_battery_hint":`This only counts while {name} may run on the battery.`,"admin.settings.allow_battery":`Allow battery`,"admin.settings.action_value":`Value`,"admin.settings.section.options":`Site options`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Input groups`,"admin.settings.section.tiers":`Tiers`,"admin.settings.section.loads":`Loads`,"admin.settings.add_load":`+ Add load`,"admin.settings.remove":`Remove`,"admin.settings.open_in_ha":`Open in Home Assistant`,"admin.settings.move_up":`Move {name} up`,"admin.settings.move_down":`Move {name} down`,"admin.settings.drag":`Drag to reorder`,"admin.settings.moved":`{name} moved to position {position}`,"admin.settings.remove_tier_title":`Remove tier {name}? It still has loads.`,"admin.settings.move_loads_to":`Move its loads to`,"admin.settings.remove_loads_too":`Remove them too`,"admin.settings.action_reset":`The target changed, so the shed action was reset.`,"admin.settings.remove_source_title":`Remove source {name}? It is still in use.`,"admin.settings.take_out_of_them":`Remove it and take it out of them`,"admin.settings.used_by_tiers":`Allowed in tiers: {names}`,"admin.settings.used_by_groups":`Member of input groups: {names}`,"admin.settings.remove_group_too":`Also remove input group {name}, which would be left with one source`,"admin.settings.new_tier":`New tier`,"admin.settings.new_load":`New load`,"admin.settings.state_map.state":`State {state}`,"admin.settings.state_map.unmapped":`Not mapped`,"admin.settings.state_map.title":`What each state of {name} means`,"admin.settings.state_map.help":`States left "Not mapped" are treated as unknown.`,"admin.settings.work_out_roles":`Work out roles`,"admin.settings.reverse_direction":`Reverse direction`,"admin.settings.roles_stale":`Sensors changed — work out roles again`,"admin.settings.role.flow":`power flow`,"admin.settings.role.line_live":`line presence (on/off)`,"admin.settings.role.status":`status`,"admin.settings.role.hint":`hint`,"admin.settings.role.line_voltage":`line voltage (shows the line is live)`,"admin.settings.role.voltage":`voltage (converts between watts and amps)`,"admin.settings.role.current":`current`,"admin.settings.role.soc":`state of charge`,"admin.settings.role.battery_voltage":`battery voltage`,"admin.settings.role.battery_power":`battery power`,"admin.settings.role.capacity":`capacity`,"admin.settings.role.solar":`solar power`,"admin.settings.role_short.flow":`power it supplies`,"admin.settings.role_short.line_live":`shows it's live`,"admin.settings.role_short.line_live_generator":`shows it runs`,"admin.settings.role_short.line_voltage":`shows it's live`,"admin.settings.role_short.line_voltage_generator":`shows it runs`,"admin.settings.role_short.status":`its status`,"admin.settings.role_short.hint":`a hint`,"admin.settings.role_short.voltage":`voltage`,"admin.settings.role_short.current":`current`,"admin.settings.role_short.soc":`charge`,"admin.settings.role_short.battery_voltage":`battery voltage`,"admin.settings.role_short.battery_power":`battery power`,"admin.settings.role_short.capacity":`capacity`,"admin.settings.role_short.solar":`solar power`,"admin.settings.note.battery_voltage_dropped":`The battery voltage sensor is ignored because a state-of-charge sensor was chosen.`,"admin.settings.note.cannot_tell_apart":`Load Shedder cannot tell the two sources apart without a sensor of their own; while the input is live it assumes the tighter limit.`,"admin.settings.note.slow_sensor":`This sensor updates slowly, so a strict cap may react too late. If the inverter enforces the limit itself, set that under Breaker limit; otherwise choose a faster flow sensor.`,"admin.settings.suggest_failed":`Could not look up this target. Pick it again once the entity exists.`,"admin.settings.changes_region":`Unsaved changes`,"admin.settings.count":`{count} changes`,"admin.settings.count_one":`1 change`,"admin.settings.problem_count":`{count} problems`,"admin.settings.problem_count_one":`1 problem`,"admin.settings.show":`Show`,"admin.settings.discard":`Discard`,"admin.settings.save":`Save`,"admin.settings.saving":`Saving…`,"admin.settings.conflict":`This site was changed somewhere else, so your edits cannot be saved on top of it. Affected:`,"admin.settings.reload":`Reload`,"admin.settings.keep_editing":`Keep my edits for now`,"admin.settings.discard_confirm":`Discard all your unsaved changes?`,"admin.settings.leave_confirm":`Your unsaved changes stay in this browser tab. Leave this page?`,"admin.settings.remove_warning":`Removing deletes the devices, entities and history of these items:`,"admin.settings.earlier_problems":`This site has problems saved earlier. Fix them to save.`,"admin.settings.restore":`You have unsaved changes from earlier in this browser tab.`,"admin.settings.restore_action":`Restore`,"admin.settings.restore_stale":`Your earlier unsaved changes no longer fit this site and were dropped.`,"admin.settings.save_failed":`Saving failed; nothing was changed`,"admin.settings.not_back":`The site has not come back after saving (state: {state}). Check it in Home Assistant.`,"admin.settings.not_loaded":`This site is not loaded right now. Your changes are kept.`,"admin.settings.load_failed":`The site could not be read. Trying again…`,"admin.settings.reloading":`Saved. Reloading the site…`,"admin.settings.loading":`Loading the site…`,"admin.settings.entry_state.loaded":`Loaded`,"admin.settings.entry_state.setup_in_progress":`Setting up`,"admin.settings.entry_state.setup_error":`Setup failed`,"admin.settings.entry_state.setup_retry":`Waiting to retry setup`,"admin.settings.entry_state.not_loaded":`Not loaded`,"admin.settings.entry_state.failed_unload":`Unload failed`,"admin.settings.entry_state.migration_error":`Migration failed`,"admin.settings.entry_state.unload_in_progress":`Unloading`,"admin.settings.topic.source.sensors":`Name and sensors`,"admin.settings.topic.source.limit":`Breaker limit`,"admin.settings.topic.source.generator":`Generator control`,"admin.settings.topic.source.advanced":`Advanced`,"admin.settings.sub.how_it_starts":`How it starts`,"admin.settings.sub.when_to_run":`When to run it`,"admin.settings.more.limits":`More limit settings`,"admin.settings.more.quiet":`Quiet hours`,"admin.settings.more.runtimes":`Run times and failure checks`,"admin.settings.more.input_sensors":`Input and position sensors`,"admin.settings.gate.generator":`Load Shedder starts and stops the generator`,"admin.settings.gate.generator_off":`Off: you start it yourself. Turn on to choose the switch that starts it, and when.`,"admin.placeholder.no_limit":`No limit`,"admin.help.source.group":`Pick the other source when both reach the house through the same inverter input.`,"admin.help.source.sensors_grid":`Load Shedder reads these to tell whether the grid is live and how much it supplies.`,"admin.help.input_group.members":`Sources that reach the house through this one inverter input.`,"admin.help.input_group.mode":`Automatic: a transfer switch picks the source by itself.`,"admin.help.input_group.preferred":`The source the switch chooses when both are there.`,"admin.help.source.sensors_generator":`Load Shedder reads these to tell whether the generator is running and how much it supplies.`,"admin.help.source.sensors_solar":`Load Shedder uses solar power to keep devices on when there is a surplus.`,"admin.help.source.advanced":`Power flow, line live and voltage tuning, and what each state of a status sensor means.`,"admin.help.source.cap.target_pct":`Load Shedder starts switching devices off above {pct} % of the breaker: {amps} A here.`,"admin.help.source.cap.inverter_limit_entity":`A sensor that states the current the inverter allows from this source.`,"admin.help.source.cap.profile":`Some breakers hold a small overload for a while. Load Shedder then waits before switching devices off.`,"admin.help.source.generator.output_mode":`Hold: the switch stays on while the generator should run. Pulse: a short press starts it and another stops it.`,"admin.help.source.generator.warmup_s":`Load Shedder waits this long after it starts before it counts on its power.`,"admin.help.source.generator.household_may_start":`Shows Start and Stop for this generator on the household panel.`,"admin.help.source.voltage.min_v":`Below this the line counts as not live.`,"admin.settings.topic.input_group.members":`Name and sources`,"admin.settings.topic.input_group.mode":`How the input switches`,"admin.field.source.name":`Name`,"admin.field.source.sensors":`Sensors`,"admin.field.source.group":`Shares an inverter input with`,"admin.field.source.cap.max_current_a":`Breaker size`,"admin.field.source.cap.max_power_w":`Maximum power`,"admin.field.source.cap.target_pct":`Stay below`,"admin.field.source.cap.profile":`When the limit is passed`,"admin.field.source.cap.tolerant_over_pct":`Allowed overload`,"admin.field.source.cap.tolerant_duration_s":`For up to`,"admin.field.source.cap.inverter_enforced":`The inverter limits what it draws from this source`,"admin.field.source.cap.inverter_limit_entity":`Inverter's limit for this source (optional)`,"admin.field.source.generator.output_entity":`Start switch`,"admin.field.source.generator.output_mode":`How the switch works`,"admin.field.source.generator.starting":`Starting sensor`,"admin.field.source.generator.starting.state_map":`Starting sensor states`,"admin.field.source.generator.warmup_s":`Warm-up`,"admin.field.source.generator.start_soc_below":`Start when battery below`,"admin.field.source.generator.start_load_above_w":`Start when house load above`,"admin.field.source.generator.start_permission_entity":`Start permission`,"admin.field.source.generator.stop_soc_above":`Stop when battery above`,"admin.field.source.generator.stop_load_below_w":`Stop when house load below`,"admin.field.source.generator.stop_when_source_available":`Stop when this source is back`,"admin.field.source.generator.quiet_start":`Quiet hours from`,"admin.field.source.generator.quiet_end":`Quiet hours until`,"admin.field.source.generator.quiet_start_soc_below":`Quiet hours: start when battery below`,"admin.field.source.generator.quiet_start_load_above_w":`Quiet hours: start when house load above`,"admin.field.source.generator.min_run_s":`Minimum run`,"admin.field.source.generator.max_run_s":`Maximum run`,"admin.field.source.generator.cooldown_s":`Cool-down`,"admin.field.source.generator.rest_s":`Rest`,"admin.field.source.generator.fail_start_s":`Failed start after`,"admin.field.source.generator.fail_stop_s":`Failed stop after`,"admin.field.source.generator.household_may_start":`The household may start it`,"admin.field.source.flow.threshold":`Power flow threshold`,"admin.field.source.flow.sign":`Power flow direction`,"admin.field.source.flow.max_age_s":`Power flow maximum age`,"admin.field.source.evidence:line_live.threshold":`Line live threshold`,"admin.field.source.evidence:line_live.on_states":`Line live states`,"admin.field.source.evidence:line_live.max_age_s":`Line live maximum age`,"admin.field.source.evidence:hint.entity_id":`Hint sensor`,"admin.field.source.evidence:status.state_map":`Status sensor states`,"admin.field.source.evidence:hint.state_map":`Hint sensor states`,"admin.field.source.voltage.nominal_v":`Nominal voltage`,"admin.field.source.voltage.min_v":`Lowest voltage`,"admin.field.source.voltage.pf_estimate":`Power factor`,"admin.field.source.battery.power_sign":`Power direction`,"admin.field.source.battery.capacity_kwh":`Capacity`,"admin.field.source.battery.inverter_output_entity":`Output power sensor (optional)`,"admin.field.input_group.name":`Name`,"admin.field.input_group.members":`Sources`,"admin.field.input_group.add_source":`+ Add source`,"admin.field.input_group.mode":`How the input switches`,"admin.field.input_group.input_present.entity_id":`Input sensor`,"admin.field.input_group.input_present.threshold":`Threshold`,"admin.field.input_group.input_present.on_states":`On states`,"admin.field.input_group.input_present.max_age_s":`Maximum age`,"admin.field.input_group.preferred":`Preferred source`,"admin.field.input_group.position.entity_id":`Position sensor`,"admin.field.choice.cap_profile.strict":`Act at once`,"admin.field.choice.cap_profile.tolerant":`Allow a short overload`,"admin.field.choice.output_mode.hold":`Hold`,"admin.field.choice.output_mode.pulse":`Pulse`,"admin.field.choice.sign.normal":`Normal`,"admin.field.choice.sign.reversed":`Reversed`,"admin.field.choice.group_mode.manual":`By hand`,"admin.field.choice.group_mode.ats":`Automatic switch`,"admin.field.choice.status_value.connected":`Connected`,"admin.field.choice.status_value.running":`Running`,"admin.field.choice.status_value.starting":`Starting`,"admin.field.choice.status_value.off":`Off`,"admin.settings.add_source":`+ Add power source`,"admin.settings.source_kind":`What kind of power source?`,"admin.field.choice.source_kind.grid":`Grid`,"admin.field.choice.source_kind.generator":`Generator`,"admin.field.choice.source_kind.battery":`Battery`,"admin.field.choice.source_kind.solar":`Solar`,"admin.settings.breaker_size":`Breaker size`,"admin.settings.sensors_help":`Pre-filled with the sensors that look like they belong to this source. Load Shedder works out what each one tells it.`,"admin.settings.breaker_help":`The rest of the limit settings are on the source's own page once it is added.`,"admin.settings.generator_later":`You can turn this on now or later on its page.`,"admin.settings.shares_input_with":`Shares an inverter input with`,"admin.settings.shares_none":`Does not share`,"admin.settings.input_sensor":`Sensor that shows the shared input is live`,"admin.settings.position_map":`Which source is connected in each state`,"admin.settings.use_map":`Use this map`,"admin.settings.working":`Working out the roles…`,"admin.settings.add_to_changes":`Add to changes`,"admin.settings.new_source":`New power source`,"admin.settings.new_group":`New input group`,"admin.error.infer_failed":`Load Shedder could not work this out. Try again.`,"admin.error.other_source_edited":`{name} has unsaved changes — save or revert them first.`,"admin.settings.add_group":`+ Add input group`,"admin.settings.shared.none":`Does not share an input`,"admin.settings.shared.join":`Join {name}`,"admin.settings.shared.form":`Share with {name}`,"admin.settings.group_must_go":`Leaving leaves this input group with one source, so the group has to go too.`,"admin.settings.remove_group":`Remove the group`,"admin.settings.position_sensor":`Sensor that shows which source is connected`,"admin.setup.title":`Finish setup`,"admin.setup.count":`· {done} of {total} done`,"admin.setup.step_sources":`Add power sources`,"admin.setup.step_problems":`Fix problems`,"admin.setup.step_tiers":`Create tiers`,"admin.setup.step_loads":`Add loads`,"admin.setup.step_monitor":`Turn off monitor only`,"admin.setup.about_sources":`where the house gets its power`,"admin.setup.about_tiers":`groups that switch off together`,"admin.setup.about_loads":`the devices Load Shedder switches`,"admin.setup.about_monitor":`let Load Shedder switch devices`,"admin.setup.sources_count":`Sources: {n}`,"admin.setup.fix":`Fix`,"admin.setup.fix_item":`Fix {name}`,"admin.setup.start":`Start`,"admin.setup.turn_off":`Turn off`,"admin.power.title":`Power now`,"admin.power.w":`{value} W`,"admin.power.kw":`{value} kW`,"admin.power.v":`{value} V`,"admin.power.unknown":`Can't tell which source supplies the house`,"admin.power.a":`{value} A`,"admin.power.of.grid":`{used} of the grid's {size}`,"admin.power.of.generator":`{used} of the generator's {size}`,"admin.power.of.inverter":`{used} of the inverter's {size}`,"admin.power.mark":`Switches devices off from {target}`,"admin.power.over":`Over the limit · switches devices off from {target}`,"admin.power.limit_fallback":`{sensor} isn't reading. Using the {size} you entered.`,"admin.power.limit_none":`No inverter limit: Load Shedder can't protect your inverter from overload.`,"admin.power.limit_unknown":`Inverter limit unknown: {sensor} isn't reading. Load Shedder can't protect your inverter until it does.`,"admin.power.open":`Open`,"admin.shedding.title":`Shedding`,"admin.shedding.none":`Nothing switched off`,"admin.shedding.switched_off":`Devices switched off: {n}`,"admin.shedding.monitor_only":`Monitor only`,"admin.status.monitor_only":`monitor only`,"admin.setup.start_step":`Start: {step}`,"admin.setup.turn_off_monitor":`Turn off monitor only`,"admin.source.cant_tell":`Can't tell: no sensor shows it`,"admin.source.not_live":`Not live`,"admin.source.live":`Live`,"admin.source.problem":`Problem`,"admin.battery.percent":`{soc} %`,"admin.generator.start":`Start`,"admin.generator.stop":`Stop`,"admin.generator.start_named":`Start {name}`,"admin.generator.stop_named":`Stop {name}`,"admin.action.clear_failed_start_named":`Clear failed start: {name}`,"admin.action.clear_lockout_named":`Clear lockout: {name}`,"admin.load.back_in":`back in about {eta}`,"admin.load.why":`Why`,"admin.tiers.title":`Tiers and loads`,"admin.tiers.create":`Create a tier`,"admin.details.title":`Details`,"admin.details.subtitle":`How Load Shedder decided`,"admin.details.supply_value":`{source}: {evidence}`,"admin.details.also_possible":`Also possible`,"admin.details.none":`None`,"admin.details.room":`{name} room`,"admin.details.room_left":`{room} left`,"admin.details.room_target":`{room} left before the {target} target`,"admin.details.battery":`Battery`,"admin.details.readings":`Readings update`,"admin.details.every_min":`about every {n} min`,"admin.details.every_s":`about every {n} s`,"admin.details.limit":`Active limit: {value}`,"admin.supply.removed":`Removed device or source`,"admin.details.room_over":`over by {room}`,"admin.details.room_over_target":`over by {room} past the {target} target`,"admin.row.sensors.one":`{count} sensor`,"admin.row.sensors.other":`{count} sensors`,"admin.row.devices.one":`{count} device`,"admin.row.devices.other":`{count} devices`,"admin.row.band":`Off below {shed} {unit} battery, back on above {restore} {unit}`,"admin.row.runs_on":`runs on {names}`,"admin.row.no_sources":`No sources yet`,"admin.row.no_device":`No device chosen yet`,"admin.sources.title":`Power sources`,"admin.sources.groups_line":`Sources that reach the house through the same inverter input.`,"admin.sources.empty.title":`No power sources yet`,"admin.sources.empty.text":`Add the grid, a generator, a battery or solar so Load Shedder knows what supplies the house.`,"admin.sources.problem":`{name}:`,"admin.row.changed":`Changed`,"admin.row.will_be_removed":`Will be removed`,"admin.row.problems.one":`Problem`,"admin.row.problems.other":`{count} problems`,"admin.row.undo":`Undo`,"admin.tiers.empty.title":`No tiers yet`,"admin.tiers.empty.text":`A tier is a group of devices that Load Shedder switches off together. Create one to start.`,"admin.tiers.add":`+ Create tier`,"admin.loads.empty.title":`No loads yet`,"admin.loads.empty.text":`Add the devices Load Shedder may switch off.`,"admin.loads.no_tier.title":`Create a tier first`,"admin.loads.no_tier.text":`Every load belongs to a tier, so the tier decides when it is switched off.`,"admin.loads.go_tiers":`Go to Tiers`,"admin.item.menu_label":`More actions for {name}`,"admin.item.revert.source":`Revert changes to this source`,"admin.item.revert.tier":`Revert changes to this tier`,"admin.item.revert.load":`Revert changes to this load`,"admin.item.revert.input_group":`Revert changes to this input group`,"admin.settings.topic.source.inverter":`Inverter`,"admin.help.source.battery.advanced":`Capacity and power direction.`,"admin.help.source.battery.inverter_limit":`The most your inverter can supply at once. Load Shedder switches devices off before the house goes over it while it runs on the battery.`,"admin.help.source.battery.inverter_output":`Without it Load Shedder uses the house power.`,"admin.field.source.battery.inverter_max_output":`Maximum output`,"admin.inverter.no_limit":`No inverter limit: Load Shedder can't protect your inverter from overload.`,"admin.inverter.mode_number":`Enter a number`,"admin.inverter.mode_sensor":`Use a sensor`,"admin.inverter.found":`Found in Home Assistant: {name} · {value}`,"admin.inverter.use_it":`Use it`,"admin.inverter.use_it_named":`Use {name}`,"admin.setup.recommended":`Recommended: set your inverter's maximum output`,"admin.setup.recommended_about":`so Load Shedder can protect it while on battery`,"admin.setup.set_it":`Set it`,"admin.setup.set_it_about":`Set your inverter's maximum output`,"admin.power.recommended":`Set your inverter's maximum output so Load Shedder can protect it.`,"admin.now.title":`Right now`,"admin.now.keep":`Keep it`,"admin.now.on_for":`On for {duration}`,"admin.now.off":`Off`,"admin.now.keep_help":`Takes effect at once. It is not part of your unsaved changes. Automatic lets Load Shedder decide again.`,"admin.now.not_allowed":`People can't keep this device on or off by hand. Turn that on under Advanced.`,"admin.now.save_to_apply":`Save to apply your change to this.`,"admin.now.locked_help":`Load Shedder leaves it alone until you clear the lockout.`,"admin.now.until":`until {time}`,"admin.now.keep_unavailable":`Keeping it on or off isn't available right now.`,"admin.field.tier.position":`Switched off`,"admin.settings.topic.tier.band":`Battery`,"admin.settings.topic.tier.devices":`Devices in this tier`,"admin.help.tier.position":`Change the order on the Tiers page.`,"admin.help.tier.allowed_sources":`Its devices may stay on while one of these supplies the house. Choose at least one.`,"admin.help.tier.preset":`{list}, or your own values.`,"admin.help.tier.advanced":`Only while a switch is on, minimum solar surplus, and what to do when readings are too old.`,"admin.settings.more.battery":`More battery settings`,"admin.tier.position.first":`First, before {names}`,"admin.tier.position.last":`Last, after {names}`,"admin.tier.position.middle":`After {before}, before {after}`,"admin.tier.position.only":`The only tier`,"admin.settings.topic.load.now":`Right now`,"admin.help.load.entity_id":`One device can belong to one load only.`,"admin.help.load.order":`Lower numbers are switched off first. Leave empty to put it last.`,"admin.help.load.action":`The choices come from the device: turn it off, or change a setting that uses less power.`,"admin.help.load.power_entity":`Load Shedder reads how much it uses right now.`,"admin.help.load.rated_w":`Typical power while on. Used as its size when there is no reading.`,"admin.help.load.surge_factor":`How many times its rated power it draws when it starts: 3 for a compressor, 1 for a heater.`,"admin.help.load.min_times":`Protects compressors.`,"admin.help.load.override_allowed":`Shows the "Keep it" choices for this device.`,"admin.help.load.advanced":`Start-up surge, minimum on and off times, related entities, and whether people may keep it on or off by hand.`,"admin.picker.add_entity":`+ Add entity`,"admin.field.load.action_value.set_temperature":`Temperature`,"admin.field.load.action_value.set_water_temperature":`Water temperature`,"admin.field.load.action_value.set_hvac_mode":`HVAC mode`,"admin.field.load.action_value.set_preset":`Preset`,"admin.field.load.action_value.set_operation_mode":`Operation mode`,"admin.field.load.action_value.set_number":`Number`,"admin.field.load.action_value.set_option":`Option`,"admin.help.options.margin_w":`Kept free below every limit.`,"admin.help.options.battery_floor_pct":`Devices are switched off before the battery falls below this.`,"admin.help.options.nominal_v":`Used to turn amps into watts.`,"admin.help.options.house_load.mode":`Other choices: worked out from the supply, or the sum of the managed devices.`,"admin.help.options.override_durations_min":`Offered when someone keeps a device on by hand.`,"admin.help.options.pause_durations_min":`Offered when someone pauses load shedding on the household panel.`,"admin.help.options.advanced":`Timing: the gap between turning devices back on, how long readings settle, and when a sensor counts as slow.`,"admin.menu.import":`Import settings`,"admin.menu.import_dirty":`Save or discard your changes first`,"admin.import.title":`Import settings`,"admin.import.choose.title":`Choose a file`,"admin.import.choose.intro":`Replaces the sources, input groups, tiers, loads and site options of {site} with the ones in a file exported from Load Shedder. You see what changes before anything is replaced.`,"admin.import.choose.button":`Choose file`,"admin.import.choose.hint":`A .json file from "Export settings"`,"admin.import.choose.export_line":`To keep a copy of the current settings, export them first.`,"admin.import.preview.title":`What changes`,"admin.import.another":`Choose another file`,"admin.import.group.added":`Added`,"admin.import.group.changed":`Changed`,"admin.import.group.removed":`Removed`,"admin.import.group.options":`Site options`,"admin.import.kind.source":`power source`,"admin.import.kind.input_group":`input group`,"admin.import.kind.tier":`tier`,"admin.import.kind.load":`load`,"admin.import.other_settings":`Other settings`,"admin.import.other_items":`An item in the file`,"admin.import.remove_warning":`Removing an item deletes its device and the history of its entities in Home Assistant.`,"admin.import.note":`Items unchanged by the file are not listed. Monitor only is never taken from a file: the site keeps its current setting.`,"admin.import.cancel":`Cancel`,"admin.import.replace":`Replace this site's configuration`,"admin.import.error.heading":`This file can't be imported`,"admin.import.error.unknown_entities":`These entities don't exist in Home Assistant: {entities}`,"admin.import.error.id_clash":`Some of its items already belong to another site, {site}: {names}`,"admin.import.error.retyped":`Some items in the file have a different type here: {names}`,"admin.import.error.problems.one":`The file has {count} problem`,"admin.import.error.problems.other":`The file has {count} problems`,"admin.import.error.fix_hint":`Fix them in the site the file came from and export it again.`,"admin.import.error.nothing_changed":`Nothing was changed.`,"admin.import.error.not_a_file":`This isn't a settings file from Load Shedder.`,"admin.import.error.newer_version":`This file comes from a newer version of Load Shedder. Update Load Shedder first.`,"admin.import.error.failed":`The file could not be checked: {message}`,"admin.import.confirm.title":`Replace the configuration of {site}?`,"admin.import.confirm.body":`{added}, {changed} and {removed}.`,"admin.import.confirm.added.one":`{count} item is added`,"admin.import.confirm.added.other":`{count} items are added`,"admin.import.confirm.removed_names.one":`{names}'s device and history are deleted.`,"admin.import.confirm.removed_names.other":`{names}: their devices and history are deleted.`,"admin.import.confirm.undone":`This can't be undone.`,"admin.import.confirm.replace":`Replace`,"admin.import.conflict":`The settings of {site} changed since this preview. Nothing was replaced.`,"admin.import.preview_again":`Preview again`,"admin.import.error.replace_failed":`The configuration could not be replaced: {message}`,"admin.import.done":`Settings imported`,"admin.import.confirm.changed.one":`{count} changed`,"admin.import.confirm.changed.other":`{count} changed`,"admin.import.confirm.removed.one":`{count} removed`,"admin.import.confirm.removed.other":`{count} removed`,"admin.import.error.lost":`Lost the connection before Home Assistant answered. The configuration may have been replaced.`},ar:{"common.not_set_up":`Load Shedder غير مُعدّ`,"common.site_missing":`لم يُعثر على الموقع المحدد`,"common.several_sites":`يوجد أكثر من موقع. يُعرض الأول؛ اختر موقعًا من إعدادات البطاقة.`,"common.showing_site":`المعروض: {name}.`,"common.error":`فشل الإجراء: {message}`,"common.error_generic":`فشل الإجراء`,"duration.min":`{n} د`,"duration.hour":`{n} س`,"duration.hour_min":`{h} س {m} د`,"supply.title":`التغذية`,"supply.runtime":`يتبقى نحو {hours}`,"supply.runtime_none":`يتبقى أقل من دقيقة`,"supply.monitor_only":`المراقبة فقط: لا يتم فصل أي حمل`,"shedding.title":`فصل الأحمال`,"shedding.mode":`وضع فصل الأحمال`,"shedding.on":`يعمل`,"shedding.off":`متوقف`,"shedding.off_for":`متوقف {duration}`,"shedding.tiers_off":`مستويات مفصولة: {n}`,"shedding.status_supply":`يعمل على {supply}`,"shedding.supply_unknown":`التغذية غير متاحة`,"shedding.limit_pct":`{pct} % من الحد`,"shedding.limit_unknown":`الحد غير معروف`,"shedding.limit_missing_battery":`حد البطارية غير معروف`,"shedding.meter_name":`حمل التغذية`,"shedding.paused_until":`متوقف مؤقتًا حتى {time}`,"shedding.paused_open":`متوقف مؤقتًا حتى إعادة التفعيل`,"shedding.paused":`متوقف مؤقتًا`,"shedding.pause_unavailable":`الإيقاف المؤقت غير متاح الآن`,"tiers.title":`المستويات`,"tiers.level":`المستوى {level}`,"tiers.state.on":`متصل`,"tiers.state.switched_off":`مفصول`,"tiers.state.overload_only":`فقط عند الحمل الزائد`,"tiers.state.unknown":`غير معروف`,"tiers.back":`يُعاد وصله خلال نحو {eta}`,"tiers.order":`· يُفصل بدءًا من المستوى {level} فما فوق`,"tiers.turned_off_by":`أوقفه {name} عند {time}`,"tiers.turned_off_at":`أُوقف عند {time}`,"tiers.devices":`الأحمال في {name}`,"tiers.switch":`فصل عند انخفاض البطارية: {name}`,"tiers.refuses":`تبقى مفصولة عند الحاجة: {names}`,"tiers.empty_heading":`لم يتم إعداد Load Shedder بعد`,"tiers.empty_text":`اطلب من مدير Home Assistant إعداده.`,"tiers.empty_text_admin":`أضف مصادر الطاقة والمستويات والأحمال من لوحة الإدارة.`,"tiers.open_admin":`فتح لوحة الإدارة`,"state.on":`يعمل`,"state.shed":`مفصول`,"state.restoring":`تتم إعادة الوصل`,"state.override":`تجاوز`,"state.locked_out":`مقفل`,"state.unmanaged":`غير مُدار`,"state.undetermined":`غير محدد`,"state.unavailable":`غير متاح`,"load.turn_on_now":`تشغيل الآن`,"load.turn_on_now_named":`تشغيل الآن · {duration}، {name}`,"load.requested":`تم الطلب…`,"load.state_kept_on":`مُبقى موصولًا`,"load.state_kept_off":`مُبقى مفصولًا`,"load.cancel":`إلغاء`,"load.cancel_named":`إلغاء: يعود {name} إلى الوضع التلقائي`,"load.kept_on_until":`مُبقى موصولًا حتى {time}`,"load.override_unavailable":`التجاوز غير متاح`,"override.automatic":`تلقائي`,"override.keep_on":`إبقاؤه مشغّلًا {duration}`,"override.keep_off":`إبقاؤه متوقفًا`,"generator.start":`تشغيل المولّد`,"generator.stop":`إيقاف المولّد`,"generator.state.idle":`خامل`,"generator.state.start_requested":`طُلب التشغيل`,"generator.state.starting":`جارٍ بدء التشغيل`,"generator.state.running":`قيد التشغيل`,"generator.state.cooldown":`قيد التبريد`,"generator.state.failed":`فشل`,"generator.state.unavailable":`غير متاح`,"banner.connection_lost":`انقطع الاتصال`,"banner.reload_needed":`تم تحديث التكامل. أعد تحميل هذه الصفحة.`,"banner.reload":`إعادة التحميل`,"panel.site":`الموقع`,"panel.admin":`لوحة الإدارة`,"panel.title_site":`Load Shedder · {site}`,"panel.menu":`القائمة`,"panel.connecting":`جارٍ الاتصال بالتحديثات الحية…`,"card.site":`الموقع`,"card.title":`العنوان`,"card.show_generators":`إظهار المولّدات`,"card.show_pause":`إظهار التحكم بالإيقاف المؤقت`,"card.show_tiers":`إظهار المستويات`,"admin.site":`الموقع`,"admin.sites_empty":`لا توجد مواقع مُعدّة`,"admin.not_admin":`هذه اللوحة للمشرفين فقط`,"admin.title":`Load Shedder`,"admin.nav.overview":`نظرة عامة`,"admin.nav.activity":`النشاط`,"admin.nav.back":`رجوع`,"admin.nav.set_up":`للإعداد`,"admin.section.sources.intro":`من أين يحصل المنزل على الطاقة، والمداخل التي تتشاركها المصادر.`,"admin.section.tiers.intro":`مجموعات أجهزة تُفصل معًا، بالترتيب.`,"admin.section.loads.intro":`الأجهزة التي يفصلها Load Shedder، حسب المستوى.`,"admin.section.options.intro":`إعدادات الموقع بأكمله.`,"admin.menu.more":`مزيد من الإجراءات`,"admin.menu.export":`تصدير الإعدادات`,"admin.menu.release_all":`رفع الفصل عن كل الأجهزة المفصولة`,"admin.check.supply":`التغذية`,"admin.check.tier":`مستوى الأولوية`,"admin.check.guard":`حماية الحمل الزائد`,"admin.check.restore":`إعادة الوصل`,"admin.check.lockout":`القفل`,"admin.check.override":`التجاوز`,"admin.check.release":`رفع الفصل`,"admin.check.monitor_only":`المراقبة فقط`,"admin.result.ok":`سليم`,"admin.result.blocks":`يمنع`,"admin.result.info":`ملاحظة`,"admin.why.title":`لماذا الآن`,"admin.why.eta":`متوقع {time}`,"admin.source.title":`المصادر`,"admin.source.starting":`جارٍ بدء التشغيل`,"admin.action.release_all":`رفع الفصل عن الكل`,"admin.action.cancel_release":`إلغاء رفع الفصل`,"admin.action.monitor_only_on":`تشغيل وضع المراقبة فقط`,"admin.action.monitor_only_off":`إيقاف وضع المراقبة فقط`,"admin.action.clear_lockout":`مسح القفل`,"admin.action.clear_failed_start":`مسح فشل التشغيل`,"admin.action.confirm":`تأكيد`,"admin.action.cancel":`إلغاء`,"admin.confirm.release_all":`رفع الفصل عن كل الأحمال المفصولة؟ تتم إعادة وصلها تباعًا، وقد يحدث حمل زائد على التغذية.`,"admin.confirm.monitor_only_on":`تشغيل وضع المراقبة فقط؟ لن يُفصل أي حمل أو يُوصل حتى تُوقفه.`,"admin.confirm.monitor_only_off":`إيقاف وضع المراقبة فقط؟ ستُفصل الأحمال وتُوصل من جديد.`,"admin.banner.removed":`أُزيل هذا الموقع. اختر موقعًا آخر.`,"admin.banner.site_not_loaded":`الموقع المطلوب غير محمّل. يُعرض الموقع الأول بدلًا منه.`,"admin.banner.render_error":`تعذّر عرض هذه الواجهة. استخدم إجراءات load_shedder.* في أدوات المطور بدلًا منها.`,"admin.empty.sources":`لا توجد مصادر`,"admin.empty.tiers":`لا توجد مستويات أولوية`,"admin.empty.checks":`لا توجد فحوصات`,"admin.trace.filter.all":`الكل`,"admin.trace.filter.applied":`تم`,"admin.trace.filter.would":`كان سيُنفَّذ`,"admin.trace.filter.refused":`مرفوض`,"admin.trace.filter.failed":`فشل`,"admin.export.title":`تصدير الإعدادات`,"admin.export.failed":`فشل التصدير: {message}`,"admin.supply.candidates":`المصادر المرشحة: {names}`,"admin.supply.evidence":`الدلائل: {text}`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.over_target":`فوق الهدف`,"admin.source.over_cap":`فوق الحد الفعّال`,"admin.tier.level":`الرتبة {level}`,"admin.load.tier_missing":`مستوى الأولوية مفقود`,"admin.load.why_toggle":`لماذا الآن: {name}`,"admin.trace.filter_target":`الجهاز أو المصدر`,"admin.trace.filter_outcome":`النتيجة`,"admin.trace.target_removed":`جهاز أو مصدر محذوف`,"admin.trace.show_forget":`عرض الإدخالات الداخلية`,"admin.trace.action.shed":`تم فصل {target}`,"admin.trace.action.restore":`أُعيد وصل {target}`,"admin.trace.action.gen_start":`تم تشغيل {target}`,"admin.trace.action.gen_stop":`تم إيقاف {target}`,"admin.trace.action.forget":`{target}: تم نسيان الحالة`,"admin.trace.action.tier_off":`{target}: تم إيقاف فصل الأحمال`,"admin.trace.action.tier_on":`{target}: أُعيد تفعيل فصل الأحمال`,"admin.trace.action.floor_reset":`{target}: إعادة ضبط الحد الأدنى للبطارية`,"admin.section.activity.intro":`ما فعله Load Shedder ولماذا. الأحدث أولاً.`,"admin.trace.day.today":`اليوم`,"admin.trace.day.yesterday":`أمس`,"admin.trace.empty.nothing.title":`لا نشاط بعد`,"admin.trace.empty.nothing.text":`تظهر القرارات هنا عندما ينفّذ Load Shedder إجراءً أو كان سينفّذه. المراقبة فقط تسجّل ما كان سيفعله.`,"admin.trace.empty.none.title":`لا شيء يطابق هذه المرشّحات`,"admin.trace.empty.none.text":`غيّر المرشّحات لرؤية المزيد مما فعله Load Shedder.`,"admin.trace.show_all":`عرض الكل`,"admin.confirm.title":`تأكيد`,"admin.sites_loading":`جارٍ تحميل المواقع…`,"admin.field.not_a_number":`أدخل رقمًا.`,"admin.field.not_a_time":`أدخل وقتًا مثل ٢٢:٠٠.`,"admin.field.remove_value":`إزالة {value}`,"admin.field.add_value":`إضافة`,"admin.field.none":`غير محدد`,"admin.field.choose":`اختر واحدًا`,"admin.picker.search":`ابحث بالاسم أو معرّف الكيان`,"admin.picker.choose":`اختر مستشعرًا`,"admin.picker.no_match":`لا يوجد كيان مطابق.`,"admin.picker.narrow":`اكتب لتضييق القائمة`,"admin.picker.used_by":`مستخدم في {name}`,"admin.picker.missing":`مفقود`,"admin.picker.remove":`إزالة {name}`,"admin.picker.add":`+ إضافة`,"admin.picker.add_sensor":`+ إضافة مستشعر`,"admin.live.unavailable":`غير متاح`,"admin.error.action_required":`اختر ما يُفعل عند فصل هذا الحمل.`,"admin.error.allowed_sources_required":`اختر مصدرًا واحدًا على الأقل.`,"admin.error.band_hysteresis":`يجب أن تكون قيمة "إعادة الوصل فوق" أعلى من قيمة "الفصل تحت".`,"admin.error.band_incomplete":`أدخل القيمتين معًا أو اتركهما فارغتين.`,"admin.error.battery_exists":`للموقع بطارية بالفعل.`,"admin.error.battery_level_required":`اختر مستشعر حالة الشحن أو مستشعر الجهد.`,"admin.error.cap_required":`أدخل أقصى تيار أو أقصى قدرة.`,"admin.error.entity_in_use":`حمل آخر يدير هذا الكيان بالفعل.`,"admin.error.evidence_required":`اختر مستشعرًا واحدًا على الأقل يدل على وجود الكهرباء: مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.hold_needs_switch":`الوضع المستمر يحتاج إلى مخرج من نوع مفتاح أو مدخل بوليني. اختر واحدًا منهما أو انتقل إلى وضع النبضة.`,"admin.error.house_load_entity_required":`اختر مستشعر حمل المنزل.`,"admin.error.invalid_duration":`أدخل عدد دقائق صحيحًا أكبر من 0.`,"admin.error.invalid_format":`هذه القيمة غير صالحة.`,"admin.error.invalid_position_map":`اربط كل حالة بأحد الأعضاء.`,"admin.error.invalid_state_map":`استخدم القيم connected أو running أو starting أو off فقط، في قائمة أزواج بالشكل حالة: قيمة.`,"admin.error.level_in_use":`لمستوى أولوية آخر هذه الرتبة بالفعل.`,"admin.error.member_in_other_group":`يمكن أن يكون المصدر في مجموعة واحدة فقط.`,"admin.error.members_required":`اختر مصدرين على الأقل.`,"admin.error.min_v_above_nominal":`يجب ألا يزيد أدنى جهد على الجهد الاسمي.`,"admin.error.name_required":`أدخل اسمًا.`,"admin.error.not_power_sensor":`اختر مستشعرًا يقيس القدرة بوحدة W أو kW أو MW.`,"admin.error.out_of_range":`خارج النطاق المسموح.`,"admin.error.out_of_range_between":`أدخل قيمة من {min} إلى {max}{unit}.`,"admin.error.out_of_range_min":`أدخل قيمة لا تقل عن {min}{unit}.`,"admin.error.preferred_required":`اختر المصدر المفضّل من بين الأعضاء.`,"admin.error.preset_needs_percent":`قيم الضبط المسبق بالنسبة المئوية. أدخل قيم الجهد بنفسك إذا كانت البطارية تُقاس بالفولت.`,"admin.error.rated_required":`أدخل القدرة المقنّنة، أعلى من 0 W.`,"admin.error.role_taken":`هذا المستشعر يؤدي الوظيفة نفسها التي يؤديها مستشعر آخر مختار. اختر مستشعرًا واحدًا لكل وظيفة.`,"admin.error.sensor_unusable":`لا يمكن استخدام هذا المستشعر هنا. اختر مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.threshold_required":`مستشعر الجهد يحتاج إلى عتبة.`,"admin.error.tier_missing":`مستوى الأولوية هذا لم يعد موجودًا.`,"admin.error.tolerant_incomplete":`الحد المتسامح يحتاج إلى الحمل الزائد المسموح ومدة السماح به معًا.`,"admin.error.value_required":`اختر قيمة.`,"admin.error.unknown":`مشكلة: {code}`,"admin.settings.advanced":`متقدم`,"admin.settings.topic.options.house_load":`حمل المنزل`,"admin.settings.topic.options.limits":`الحدود`,"admin.settings.topic.options.choices":`الخيارات المتاحة للأشخاص`,"admin.settings.topic.options.notifications":`الإشعارات`,"admin.settings.topic.options.advanced":`متقدم`,"admin.settings.topic.tier.tier":`مستوى الأولوية`,"admin.settings.topic.tier.advanced":`متقدم`,"admin.settings.topic.load.target":`الجهاز`,"admin.settings.topic.load.action":`عند فصله`,"admin.settings.topic.load.power":`القدرة`,"admin.settings.topic.load.advanced":`متقدم`,"admin.field.options.margin_w":`هامش الأمان`,"admin.field.options.nominal_v":`جهد الشبكة`,"admin.field.options.battery_floor_pct":`الحد الأدنى للبطارية`,"admin.field.options.notify_targets":`إرسال التنبيهات إلى`,"admin.field.options.override_durations_min":`إبقاؤه مشغّلًا لمدة`,"admin.field.options.pause_durations_min":`إيقاف مؤقت لمدة`,"admin.field.options.house_load.mode":`كيف يعرف Load Shedder ذلك`,"admin.field.options.house_load.entity_id":`مستشعر طاقة المنزل`,"admin.field.options.restore_gap_s":`الفاصل بين إعادة وصل الأجهزة`,"admin.field.options.settle_s":`انتظار استقرار القراءات`,"admin.field.options.slow_sensor_warn_s":`التحذير عندما يكون المستشعر أبطأ من`,"admin.field.options.notify_rate_limit_s":`إشعار واحد كحد أقصى من كل نوع كل`,"admin.field.tier.name":`الاسم`,"admin.field.tier.allowed_sources":`تعمل على`,"admin.field.tier.preset":`الضبط المسبق`,"admin.field.tier.shed_below":`الفصل تحت`,"admin.field.tier.restore_above":`إعادة الوصل فوق`,"admin.field.tier.band_applies_on":`يُحتسب أثناء التغذية من`,"admin.field.tier.permission_entity":`فقط عند تشغيل هذا`,"admin.field.tier.surplus_min_w":`أدنى فائض شمسي`,"admin.field.tier.stale_policy":`عندما تصبح القراءات قديمة جدًا`,"admin.field.load.name":`الاسم`,"admin.field.load.entity_id":`الجهاز المراد تبديله`,"admin.field.load.tier_id":`مستوى الأولوية`,"admin.field.load.order":`ترتيب فصله ضمن مستوى الأولوية`,"admin.field.load.action":`ما يفعله Load Shedder`,"admin.field.load.power_entity":`مستشعر القدرة`,"admin.field.load.current_entity":`مستشعر التيار`,"admin.field.load.rated_w":`القدرة المقنّنة`,"admin.field.load.surge_factor":`اندفاع التشغيل`,"admin.field.load.min_on_s":`يبقى مشغّلاً على الأقل`,"admin.field.load.min_off_s":`يبقى مفصولاً على الأقل`,"admin.field.load.related_entities":`الكيانات المرتبطة`,"admin.field.load.override_allowed":`يمكن للأشخاص إبقاؤه مشغّلًا أو متوقفًا يدويًا`,"admin.field.choice.house_load_mode.none":`غير مستخدم`,"admin.field.choice.house_load_mode.measured":`مقيس بمستشعر`,"admin.field.choice.house_load_mode.derived":`مشتق من التغذية`,"admin.field.choice.house_load_mode.sum_of_loads":`مجموع الأحمال المُدارة`,"admin.field.choice.stale_policy.hold":`إبقاء الأجهزة كما هي`,"admin.field.choice.stale_policy.shed":`فصل الأجهزة`,"admin.field.choice.tier_preset.none":`بدون ضبط مسبق`,"admin.field.choice.tier_preset.conservative":`متحفظ (25 / 40)`,"admin.field.choice.tier_preset.balanced":`متوازن (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`جريء (45 / 60)`,"admin.field.choice.tier_preset.custom":`مخصّص`,"admin.field.choice.shed_action.turn_off":`إيقاف`,"admin.field.choice.shed_action.set_hvac_mode":`ضبط وضع التكييف`,"admin.field.choice.shed_action.set_preset":`تطبيق الضبط المسبق`,"admin.field.choice.shed_action.set_temperature":`ضبط درجة الحرارة`,"admin.field.choice.shed_action.set_operation_mode":`ضبط وضع التشغيل`,"admin.field.choice.shed_action.set_water_temperature":`ضبط درجة حرارة الماء`,"admin.field.choice.shed_action.set_number":`ضبط الرقم`,"admin.field.choice.shed_action.set_option":`اختيار خيار`,"admin.settings.allow_battery_hint":`لا يُحتسب هذا إلا عندما يُسمح لـ{name} بالعمل على البطارية.`,"admin.settings.allow_battery":`السماح بالبطارية`,"admin.settings.action_value":`القيمة`,"admin.settings.section.options":`إعدادات الموقع`,"admin.settings.section.sources":`المصادر`,"admin.settings.section.input_groups":`مجموعات المدخل`,"admin.settings.section.tiers":`مستويات الأولوية`,"admin.settings.section.loads":`الأحمال`,"admin.settings.add_load":`+ إضافة حمل`,"admin.settings.remove":`حذف`,"admin.settings.open_in_ha":`فتح في Home Assistant`,"admin.settings.move_up":`نقل {name} إلى الأعلى`,"admin.settings.move_down":`نقل {name} إلى الأسفل`,"admin.settings.drag":`اسحب لإعادة الترتيب`,"admin.settings.moved":`نُقل {name} إلى الموضع {position}`,"admin.settings.remove_tier_title":`حذف مستوى الأولوية {name}؟ ما زالت فيه أحمال.`,"admin.settings.move_loads_to":`نقل أحماله إلى`,"admin.settings.remove_loads_too":`حذفها أيضًا`,"admin.settings.action_reset":`تغيّر الهدف، لذلك أُعيد ضبط إجراء الفصل.`,"admin.settings.remove_source_title":`حذف المصدر {name}؟ ما زال قيد الاستخدام.`,"admin.settings.take_out_of_them":`حذفه وإخراجه منها`,"admin.settings.used_by_tiers":`مسموح في مستويات الأولوية: {names}`,"admin.settings.used_by_groups":`عضو في مجموعات المدخل: {names}`,"admin.settings.remove_group_too":`حذف مجموعة مدخل {name} أيضًا، إذ سيبقى فيها مصدر واحد`,"admin.settings.new_tier":`مستوى أولوية جديد`,"admin.settings.new_load":`حمل جديد`,"admin.settings.state_map.state":`الحالة {state}`,"admin.settings.state_map.unmapped":`غير مرتبطة`,"admin.settings.state_map.title":`معنى كل حالة من حالات {name}`,"admin.settings.state_map.help":`الحالات التي تبقى «غير مرتبطة» تُعامل على أنها مجهولة.`,"admin.settings.work_out_roles":`استنتاج الأدوار`,"admin.settings.reverse_direction":`عكس الاتجاه`,"admin.settings.roles_stale":`تغيّرت المستشعرات — استنتج الأدوار مرة أخرى`,"admin.settings.role.flow":`تدفق القدرة`,"admin.settings.role.line_live":`وجود الجهد على الخط (تشغيل/إيقاف)`,"admin.settings.role.status":`الحالة`,"admin.settings.role.hint":`تلميح`,"admin.settings.role.line_voltage":`جهد الخط (يدل على أن الخط مكهرب)`,"admin.settings.role.voltage":`الجهد (للتحويل بين الواط والأمبير)`,"admin.settings.role.current":`التيار`,"admin.settings.role.soc":`حالة الشحن`,"admin.settings.role.battery_voltage":`جهد البطارية`,"admin.settings.role.battery_power":`قدرة البطارية`,"admin.settings.role.capacity":`السعة`,"admin.settings.role.solar":`القدرة الشمسية`,"admin.settings.role_short.flow":`القدرة التي يوفّرها`,"admin.settings.role_short.line_live":`يدل على أنه مكهرب`,"admin.settings.role_short.line_live_generator":`يدل على أنه يعمل`,"admin.settings.role_short.line_voltage":`يدل على أنه مكهرب`,"admin.settings.role_short.line_voltage_generator":`يدل على أنه يعمل`,"admin.settings.role_short.status":`حالته`,"admin.settings.role_short.hint":`تلميح`,"admin.settings.role_short.voltage":`الجهد`,"admin.settings.role_short.current":`التيار`,"admin.settings.role_short.soc":`الشحن`,"admin.settings.role_short.battery_voltage":`جهد البطارية`,"admin.settings.role_short.battery_power":`قدرة البطارية`,"admin.settings.role_short.capacity":`السعة`,"admin.settings.role_short.solar":`القدرة الشمسية`,"admin.settings.note.battery_voltage_dropped":`تم تجاهل مستشعر جهد البطارية لأنك اخترت مستشعر حالة الشحن.`,"admin.settings.note.cannot_tell_apart":`لا يستطيع Load Shedder التمييز بين المصدرين دون مستشعر خاص بكل منهما؛ وما دام المدخل حيًّا فإنه يفترض الحد الأضيق.`,"admin.settings.note.slow_sensor":`يُحدَّث هذا المستشعر ببطء، لذا قد يتأخر الحد الصارم في التفاعل. إذا كان العاكس يفرض الحد بنفسه، فاضبط ذلك ضمن حد القاطع؛ وإلا فاختر مستشعر تدفق أسرع.`,"admin.settings.suggest_failed":`تعذّر البحث عن هذا الهدف. اخترْه مجددًا بعد أن يصبح الكيان موجودًا.`,"admin.settings.changes_region":`تغييرات غير محفوظة`,"admin.settings.count":`{count} تغييرات`,"admin.settings.count_one":`تغيير واحد`,"admin.settings.problem_count":`{count} مشكلات`,"admin.settings.problem_count_one":`مشكلة واحدة`,"admin.settings.show":`عرض`,"admin.settings.discard":`تجاهل`,"admin.settings.save":`حفظ`,"admin.settings.saving":`جارٍ الحفظ…`,"admin.settings.conflict":`تم تغيير هذا الموقع من مكان آخر، لذا لا يمكن حفظ تعديلاتك فوقه. المتأثر:`,"admin.settings.reload":`إعادة التحميل`,"admin.settings.keep_editing":`إبقاء تعديلاتي الآن`,"admin.settings.discard_confirm":`هل تريد تجاهل جميع التغييرات غير المحفوظة؟`,"admin.settings.leave_confirm":`تبقى تغييراتك غير المحفوظة في علامة تبويب المتصفح هذه. هل تريد مغادرة الصفحة؟`,"admin.settings.remove_warning":`يؤدي الحذف إلى مسح الأجهزة والكيانات والسجل الخاصة بهذه العناصر:`,"admin.settings.earlier_problems":`في هذا الموقع مشكلات محفوظة سابقًا. أصلحها لتتمكن من الحفظ.`,"admin.settings.restore":`لديك تغييرات غير محفوظة من وقت سابق في علامة تبويب المتصفح هذه.`,"admin.settings.restore_action":`استرجاع`,"admin.settings.restore_stale":`لم تعد تغييراتك السابقة غير المحفوظة مناسبة لهذا الموقع فتم تجاهلها.`,"admin.settings.save_failed":`فشل الحفظ؛ لم يتغير شيء`,"admin.settings.not_back":`لم يعد الموقع بعد الحفظ (الحالة: {state}). تحقق منه في Home Assistant.`,"admin.settings.not_loaded":`هذا الموقع غير محمّل حاليًا. تعديلاتك محفوظة.`,"admin.settings.load_failed":`تعذّرت قراءة الموقع. جارٍ إعادة المحاولة…`,"admin.settings.reloading":`تم الحفظ. جارٍ إعادة تحميل الموقع…`,"admin.settings.loading":`جارٍ تحميل الموقع…`,"admin.settings.entry_state.loaded":`محمّل`,"admin.settings.entry_state.setup_in_progress":`قيد الإعداد`,"admin.settings.entry_state.setup_error":`فشل الإعداد`,"admin.settings.entry_state.setup_retry":`بانتظار إعادة محاولة الإعداد`,"admin.settings.entry_state.not_loaded":`غير محمّل`,"admin.settings.entry_state.failed_unload":`فشل التفريغ`,"admin.settings.entry_state.migration_error":`فشل الترحيل`,"admin.settings.entry_state.unload_in_progress":`قيد التفريغ`,"admin.settings.topic.source.sensors":`الاسم والمستشعرات`,"admin.settings.topic.source.limit":`حد القاطع`,"admin.settings.topic.source.generator":`التحكم بالمولّد`,"admin.settings.topic.source.advanced":`متقدم`,"admin.settings.sub.how_it_starts":`كيف يبدأ التشغيل`,"admin.settings.sub.when_to_run":`متى يعمل`,"admin.settings.more.limits":`إعدادات حد إضافية`,"admin.settings.more.quiet":`ساعات الهدوء`,"admin.settings.more.runtimes":`مدد التشغيل وفحوص الأعطال`,"admin.settings.more.input_sensors":`مستشعرا المدخل والوضع`,"admin.settings.gate.generator":`يشغّل Load Shedder المولّد ويوقفه`,"admin.settings.gate.generator_off":`متوقف: أنت من يشغّل المولّد. فعّل الخيار لاختيار المفتاح الذي يبدأ التشغيل ومتى.`,"admin.placeholder.no_limit":`بلا حد`,"admin.help.source.group":`اختر المصدر الآخر إذا كان كلاهما يصل إلى المنزل عبر مدخل العاكس نفسه.`,"admin.help.source.sensors_grid":`يقرأ Load Shedder هذه المستشعرات ليعرف هل الشبكة متصلة وكم تمدّ به.`,"admin.help.input_group.members":`مصادر تصل إلى المنزل عبر مدخل العاكس الواحد هذا.`,"admin.help.input_group.mode":`تلقائي: مفتاح تحويل يختار المصدر بنفسه.`,"admin.help.input_group.preferred":`المصدر الذي يختاره المفتاح عند توفر المصدرين.`,"admin.help.source.sensors_generator":`يقرأ Load Shedder هذه المستشعرات ليعرف هل المولّد قيد التشغيل وكم يمدّ به.`,"admin.help.source.sensors_solar":`يستخدم Load Shedder الطاقة الشمسية لإبقاء الأجهزة موصولة عند وجود فائض.`,"admin.help.source.advanced":`ضبط تدفق الطاقة وتوفّر الخط والجهد، ومعنى كل حالة من حالات مستشعر الحالة.`,"admin.help.source.cap.target_pct":`يبدأ Load Shedder بفصل الأجهزة عند تجاوز {pct} % من القاطع: {amps} أمبير هنا.`,"admin.help.source.cap.inverter_limit_entity":`مستشعر يذكر التيار الذي يسمح به العاكس من هذا المصدر.`,"admin.help.source.cap.profile":`بعض القواطع تتحمل حملاً زائداً صغيراً لبعض الوقت. عندها ينتظر Load Shedder قبل فصل الأجهزة.`,"admin.help.source.generator.output_mode":`مستمر: يبقى المفتاح موصولاً ما دام المولّد مطلوباً. نبضة: ضغطة قصيرة تبدأ التشغيل وأخرى توقفه.`,"admin.help.source.generator.warmup_s":`ينتظر Load Shedder هذه المدة بعد بدء التشغيل قبل أن يعتمد على قدرته.`,"admin.help.source.generator.household_may_start":`يعرض زرّي التشغيل والإيقاف لهذا المولّد في لوحة أفراد المنزل.`,"admin.help.source.voltage.min_v":`دون هذا الجهد يُعدّ الخط غير متصل.`,"admin.settings.topic.input_group.members":`الاسم والمصادر`,"admin.settings.topic.input_group.mode":`كيف يتحوّل المدخل`,"admin.field.source.name":`الاسم`,"admin.field.source.sensors":`المستشعرات`,"admin.field.source.group":`يشارك مدخل العاكس مع`,"admin.field.source.cap.max_current_a":`حجم القاطع`,"admin.field.source.cap.max_power_w":`أقصى قدرة`,"admin.field.source.cap.target_pct":`البقاء دون`,"admin.field.source.cap.profile":`عند تجاوز الحد`,"admin.field.source.cap.tolerant_over_pct":`الحمل الزائد المسموح`,"admin.field.source.cap.tolerant_duration_s":`لمدة تصل إلى`,"admin.field.source.cap.inverter_enforced":`العاكس يحدّ ما يسحبه من هذا المصدر`,"admin.field.source.cap.inverter_limit_entity":`حد العاكس لهذا المصدر (اختياري)`,"admin.field.source.generator.output_entity":`مفتاح التشغيل`,"admin.field.source.generator.output_mode":`طريقة عمل المفتاح`,"admin.field.source.generator.starting":`مستشعر بدء التشغيل`,"admin.field.source.generator.starting.state_map":`حالات مستشعر بدء التشغيل`,"admin.field.source.generator.warmup_s":`فترة الإحماء`,"admin.field.source.generator.start_soc_below":`التشغيل عند هبوط البطارية عن`,"admin.field.source.generator.start_load_above_w":`التشغيل عند ارتفاع حمل المنزل عن`,"admin.field.source.generator.start_permission_entity":`إذن التشغيل`,"admin.field.source.generator.stop_soc_above":`الإيقاف عند ارتفاع البطارية عن`,"admin.field.source.generator.stop_load_below_w":`الإيقاف عند هبوط حمل المنزل عن`,"admin.field.source.generator.stop_when_source_available":`الإيقاف عند عودة هذا المصدر`,"admin.field.source.generator.quiet_start":`ساعات الهدوء من`,"admin.field.source.generator.quiet_end":`ساعات الهدوء حتى`,"admin.field.source.generator.quiet_start_soc_below":`ساعات الهدوء: التشغيل عند هبوط البطارية عن`,"admin.field.source.generator.quiet_start_load_above_w":`ساعات الهدوء: التشغيل عند ارتفاع حمل المنزل عن`,"admin.field.source.generator.min_run_s":`أقل مدة تشغيل`,"admin.field.source.generator.max_run_s":`أقصى مدة تشغيل`,"admin.field.source.generator.cooldown_s":`مدة التبريد`,"admin.field.source.generator.rest_s":`الراحة`,"admin.field.source.generator.fail_start_s":`فشل التشغيل بعد`,"admin.field.source.generator.fail_stop_s":`فشل الإيقاف بعد`,"admin.field.source.generator.household_may_start":`يُسمح لأفراد المنزل بتشغيله`,"admin.field.source.flow.threshold":`عتبة تدفق القدرة`,"admin.field.source.flow.sign":`اتجاه تدفق القدرة`,"admin.field.source.flow.max_age_s":`أقصى عمر لقراءة التدفق`,"admin.field.source.evidence:line_live.threshold":`عتبة وجود الخط`,"admin.field.source.evidence:line_live.on_states":`حالات وجود الخط`,"admin.field.source.evidence:line_live.max_age_s":`أقصى عمر لقراءة الخط`,"admin.field.source.evidence:hint.entity_id":`مستشعر التلميح`,"admin.field.source.evidence:status.state_map":`حالات مستشعر الحالة`,"admin.field.source.evidence:hint.state_map":`حالات مستشعر التلميح`,"admin.field.source.voltage.nominal_v":`الجهد الاسمي`,"admin.field.source.voltage.min_v":`أدنى جهد`,"admin.field.source.voltage.pf_estimate":`معامل القدرة`,"admin.field.source.battery.power_sign":`اتجاه القدرة`,"admin.field.source.battery.capacity_kwh":`السعة`,"admin.field.source.battery.inverter_output_entity":`مستشعر قدرة الخرج (اختياري)`,"admin.field.input_group.name":`الاسم`,"admin.field.input_group.members":`المصادر`,"admin.field.input_group.add_source":`+ إضافة مصدر`,"admin.field.input_group.mode":`كيف يتحوّل المدخل`,"admin.field.input_group.input_present.entity_id":`مستشعر المدخل`,"admin.field.input_group.input_present.threshold":`العتبة`,"admin.field.input_group.input_present.on_states":`حالات التشغيل`,"admin.field.input_group.input_present.max_age_s":`أقصى عمر للقراءة`,"admin.field.input_group.preferred":`المصدر المفضّل`,"admin.field.input_group.position.entity_id":`مستشعر الوضع`,"admin.field.choice.cap_profile.strict":`التصرف فوراً`,"admin.field.choice.cap_profile.tolerant":`السماح بحمل زائد قصير`,"admin.field.choice.output_mode.hold":`مستمر`,"admin.field.choice.output_mode.pulse":`نبضة`,"admin.field.choice.sign.normal":`عادي`,"admin.field.choice.sign.reversed":`معكوس`,"admin.field.choice.group_mode.manual":`يدوي`,"admin.field.choice.group_mode.ats":`تحويل تلقائي`,"admin.field.choice.status_value.connected":`متصل`,"admin.field.choice.status_value.running":`يعمل`,"admin.field.choice.status_value.starting":`يبدأ`,"admin.field.choice.status_value.off":`متوقف`,"admin.settings.add_source":`+ إضافة مصدر طاقة`,"admin.settings.source_kind":`ما نوع مصدر الطاقة؟`,"admin.field.choice.source_kind.grid":`الشبكة`,"admin.field.choice.source_kind.generator":`المولّد`,"admin.field.choice.source_kind.battery":`البطارية`,"admin.field.choice.source_kind.solar":`الطاقة الشمسية`,"admin.settings.breaker_size":`سعة القاطع`,"admin.settings.sensors_help":`مملوءة مسبقًا بالمستشعرات التي يبدو أنها تخص هذا المصدر. يستنتج Load Shedder ما يدل عليه كل مستشعر.`,"admin.settings.breaker_help":`بقية إعدادات الحد في صفحة المصدر نفسه بعد إضافته.`,"admin.settings.generator_later":`يمكنك تفعيل هذا الآن أو لاحقًا من صفحته.`,"admin.settings.shares_input_with":`يشارك مدخل العاكس مع`,"admin.settings.shares_none":`لا يشارك`,"admin.settings.input_sensor":`مستشعر يبيّن أن المدخل المشترك موصول`,"admin.settings.position_map":`أي مصدر موصول في كل حالة`,"admin.settings.use_map":`استخدام هذه الخريطة`,"admin.settings.working":`جارٍ استنتاج الأدوار…`,"admin.settings.add_to_changes":`إضافة إلى التغييرات`,"admin.settings.new_source":`مصدر طاقة جديد`,"admin.settings.new_group":`مجموعة مدخل جديدة`,"admin.error.infer_failed":`تعذّر على Load Shedder استنتاج ذلك. حاول مرة أخرى.`,"admin.error.other_source_edited":`في {name} تعديلات غير محفوظة. احفظها أو تراجع عنها أولًا.`,"admin.settings.add_group":`+ إضافة مجموعة مدخل`,"admin.settings.shared.none":`لا يشارك مدخلاً`,"admin.settings.shared.join":`الانضمام إلى {name}`,"admin.settings.shared.form":`المشاركة مع {name}`,"admin.settings.group_must_go":`مغادرة المجموعة تترك فيها مصدراً واحداً، لذا تُحذف المجموعة أيضاً.`,"admin.settings.remove_group":`حذف المجموعة`,"admin.settings.position_sensor":`مستشعر يبيّن أي مصدر موصول`,"admin.setup.title":`إكمال الإعداد`,"admin.setup.count":`· تم {done} من {total}`,"admin.setup.step_sources":`إضافة مصادر الطاقة`,"admin.setup.step_problems":`معالجة المشاكل`,"admin.setup.step_tiers":`إنشاء مستويات الأولوية`,"admin.setup.step_loads":`إضافة الأحمال`,"admin.setup.step_monitor":`إيقاف وضع المراقبة فقط`,"admin.setup.about_sources":`من أين يحصل المنزل على الطاقة`,"admin.setup.about_tiers":`مجموعات تُفصل معًا`,"admin.setup.about_loads":`الأجهزة التي يتحكم بها Load Shedder`,"admin.setup.about_monitor":`السماح لـ Load Shedder بفصل الأجهزة`,"admin.setup.sources_count":`المصادر: {n}`,"admin.setup.fix":`إصلاح`,"admin.setup.fix_item":`إصلاح {name}`,"admin.setup.start":`ابدأ`,"admin.setup.turn_off":`إيقاف`,"admin.power.title":`القدرة الآن`,"admin.power.w":`{value} واط`,"admin.power.kw":`{value} ك.واط`,"admin.power.v":`{value} فولت`,"admin.power.unknown":`تعذّر معرفة المصدر الذي يغذّي المنزل`,"admin.power.a":`{value} أمبير`,"admin.power.of.grid":`{used} من حد الشبكة البالغ {size}`,"admin.power.of.generator":`{used} من حد المولّد البالغ {size}`,"admin.power.of.inverter":`{used} من حد العاكس البالغ {size}`,"admin.power.mark":`يبدأ فصل الأجهزة عند {target}`,"admin.power.over":`تجاوز الحد · يبدأ فصل الأجهزة عند {target}`,"admin.power.limit_fallback":`{sensor} لا يقرأ. يُستخدم {size} الذي أدخلته.`,"admin.power.limit_none":`لا يوجد حد للعاكس: لا يستطيع Load Shedder حماية العاكس من الحمل الزائد.`,"admin.power.limit_unknown":`حد العاكس غير معروف: {sensor} لا يقرأ. لا يستطيع Load Shedder حماية العاكس إلى أن يقرأ.`,"admin.power.open":`فتح`,"admin.shedding.title":`الفصل`,"admin.shedding.none":`لا شيء مفصول`,"admin.shedding.switched_off":`أجهزة مفصولة: {n}`,"admin.shedding.monitor_only":`المراقبة فقط`,"admin.status.monitor_only":`المراقبة فقط`,"admin.setup.start_step":`ابدأ: {step}`,"admin.setup.turn_off_monitor":`إيقاف وضع المراقبة فقط`,"admin.source.cant_tell":`لا يمكن معرفة ذلك: لا يوجد مستشعر يُظهره`,"admin.source.not_live":`غير متاح الآن`,"admin.source.live":`متاح الآن`,"admin.source.problem":`مشكلة`,"admin.battery.percent":`{soc} %`,"admin.generator.start":`تشغيل`,"admin.generator.stop":`إيقاف`,"admin.generator.start_named":`تشغيل {name}`,"admin.generator.stop_named":`إيقاف {name}`,"admin.action.clear_failed_start_named":`مسح فشل التشغيل: {name}`,"admin.action.clear_lockout_named":`مسح القفل: {name}`,"admin.load.back_in":`يعود خلال نحو {eta}`,"admin.load.why":`لماذا`,"admin.tiers.title":`مستويات الأولوية والأحمال`,"admin.tiers.create":`إنشاء مستوى أولوية`,"admin.details.title":`التفاصيل`,"admin.details.subtitle":`كيف قرّر Load Shedder`,"admin.details.supply_value":`{source}: {evidence}`,"admin.details.also_possible":`ممكن أيضًا`,"admin.details.none":`لا شيء`,"admin.details.room":`القدرة المتاحة في {name}`,"admin.details.room_left":`المتبقي {room}`,"admin.details.room_target":`المتبقي {room} قبل هدف {target}`,"admin.details.battery":`البطارية`,"admin.details.readings":`تحديث القراءات`,"admin.details.every_min":`كل {n} دقيقة تقريبًا`,"admin.details.every_s":`كل {n} ثانية تقريبًا`,"admin.details.limit":`الحد الفعّال: {value}`,"admin.supply.removed":`جهاز أو مصدر محذوف`,"admin.details.room_over":`تجاوز بمقدار {room}`,"admin.details.room_over_target":`تجاوز بمقدار {room} فوق الهدف {target}`,"admin.row.sensors.zero":`لا مستشعرات`,"admin.row.sensors.one":`مستشعر واحد`,"admin.row.sensors.two":`مستشعران`,"admin.row.sensors.few":`{count} مستشعرات`,"admin.row.sensors.many":`{count} مستشعرًا`,"admin.row.sensors.other":`{count} مستشعر`,"admin.row.devices.zero":`لا أجهزة`,"admin.row.devices.one":`جهاز واحد`,"admin.row.devices.two":`جهازان`,"admin.row.devices.few":`{count} أجهزة`,"admin.row.devices.many":`{count} جهازًا`,"admin.row.devices.other":`{count} جهاز`,"admin.row.band":`يُفصل تحت {shed} {unit} من البطارية، ويُعاد الوصل فوق {restore} {unit}`,"admin.row.runs_on":`يعمل على {names}`,"admin.row.no_sources":`لا مصادر بعد`,"admin.row.no_device":`لم يُختر جهاز بعد`,"admin.sources.title":`مصادر الطاقة`,"admin.sources.groups_line":`المصادر التي تصل إلى المنزل عبر مدخل العاكس نفسه.`,"admin.sources.empty.title":`لا مصادر طاقة بعد`,"admin.sources.empty.text":`أضف الشبكة أو المولّد أو البطارية أو الطاقة الشمسية ليعرف Load Shedder ما الذي يغذّي المنزل.`,"admin.sources.problem":`{name}:`,"admin.row.changed":`معدّل`,"admin.row.will_be_removed":`سيُحذف`,"admin.row.problems.zero":`لا مشكلات`,"admin.row.problems.one":`مشكلة`,"admin.row.problems.two":`مشكلتان`,"admin.row.problems.few":`{count} مشكلات`,"admin.row.problems.many":`{count} مشكلة`,"admin.row.problems.other":`{count} مشكلة`,"admin.row.undo":`تراجع`,"admin.tiers.empty.title":`لا مستويات أولوية بعد`,"admin.tiers.empty.text":`مستوى الأولوية مجموعة أجهزة يفصلها Load Shedder معًا. أنشئ مستوى للبدء.`,"admin.tiers.add":`+ إنشاء مستوى أولوية`,"admin.loads.empty.title":`لا أحمال بعد`,"admin.loads.empty.text":`أضف الأجهزة التي يجوز لـ Load Shedder فصلها.`,"admin.loads.no_tier.title":`أنشئ مستوى أولوية أولًا`,"admin.loads.no_tier.text":`كل حمل ينتمي إلى مستوى أولوية، والمستوى هو الذي يحدّد متى يُفصل.`,"admin.loads.go_tiers":`الانتقال إلى مستويات الأولوية`,"admin.item.menu_label":`مزيد من الإجراءات لـ {name}`,"admin.item.revert.source":`التراجع عن تعديلات هذا المصدر`,"admin.item.revert.tier":`التراجع عن تعديلات مستوى الأولوية هذا`,"admin.item.revert.load":`التراجع عن تعديلات هذا الحمل`,"admin.item.revert.input_group":`التراجع عن تعديلات مجموعة المدخل هذه`,"admin.settings.topic.source.inverter":`العاكس`,"admin.help.source.battery.advanced":`السعة واتجاه القدرة.`,"admin.help.source.battery.inverter_limit":`أقصى قدرة يستطيع العاكس تزويدها دفعة واحدة. يفصل Load Shedder الأجهزة قبل أن يتجاوز المنزل هذا الحد أثناء العمل على البطارية.`,"admin.help.source.battery.inverter_output":`بدونه يستخدم Load Shedder قدرة المنزل.`,"admin.field.source.battery.inverter_max_output":`أقصى خرج`,"admin.inverter.no_limit":`لا يوجد حد للعاكس: لا يستطيع Load Shedder حماية العاكس من الحمل الزائد.`,"admin.inverter.mode_number":`إدخال رقم`,"admin.inverter.mode_sensor":`استخدام مستشعر`,"admin.inverter.found":`وُجد في Home Assistant: {name} · {value}`,"admin.inverter.use_it":`استخدمه`,"admin.inverter.use_it_named":`استخدام {name}`,"admin.setup.recommended":`موصى به: حدد أقصى خرج للعاكس`,"admin.setup.recommended_about":`ليتمكن Load Shedder من حمايته أثناء العمل على البطارية`,"admin.setup.set_it":`تحديده`,"admin.setup.set_it_about":`حدد أقصى خرج للعاكس`,"admin.power.recommended":`حدد أقصى خرج للعاكس ليتمكن Load Shedder من حمايته.`,"admin.now.title":`الآن`,"admin.now.keep":`إبقاؤه`,"admin.now.on_for":`مشغّل لمدة {duration}`,"admin.now.off":`متوقف`,"admin.now.keep_help":`يسري فورًا. ليس جزءًا من تغييراتك غير المحفوظة. الوضع التلقائي يترك القرار لـ Load Shedder من جديد.`,"admin.now.not_allowed":`لا يمكن للمستخدمين إبقاء هذا الجهاز مشغّلًا أو متوقفًا يدويًا. فعّل ذلك ضمن خيارات متقدمة.`,"admin.now.save_to_apply":`احفظ لتطبيق تغييرك على هذا.`,"admin.now.locked_help":`يتركه Load Shedder وشأنه إلى أن تمسح القفل.`,"admin.now.until":`حتى {time}`,"admin.now.keep_unavailable":`إبقاء الجهاز مشغّلًا أو متوقفًا غير متاح حاليًا.`,"admin.field.tier.position":`الفصل`,"admin.settings.topic.tier.band":`البطارية`,"admin.settings.topic.tier.devices":`الأجهزة في هذا المستوى`,"admin.help.tier.position":`غيّر الترتيب من صفحة مستويات الأولوية.`,"admin.help.tier.allowed_sources":`يمكن لأجهزته أن تبقى قيد التشغيل ما دام أحد هذه المصادر يغذّي المنزل. اختر واحدًا على الأقل.`,"admin.help.tier.preset":`{list}، أو قيمك الخاصة.`,"admin.help.tier.advanced":`الاشتراط بمفتاح مشغّل، وأدنى فائض شمسي، وما يُفعل عندما تصبح القراءات قديمة جدًا.`,"admin.settings.more.battery":`مزيد من إعدادات البطارية`,"admin.tier.position.first":`أولًا، قبل {names}`,"admin.tier.position.last":`أخيرًا، بعد {names}`,"admin.tier.position.middle":`بعد {before}، قبل {after}`,"admin.tier.position.only":`مستوى الأولوية الوحيد`,"admin.settings.topic.load.now":`الآن`,"admin.help.load.entity_id":`يمكن أن ينتمي جهاز واحد إلى حِمل واحد فقط.`,"admin.help.load.order":`تُفصل الأرقام الأصغر أولاً. اتركه فارغاً لوضعه في الآخر.`,"admin.help.load.action":`تأتي الخيارات من الجهاز: إيقافه، أو تغيير إعداد يستهلك قدرة أقل.`,"admin.help.load.power_entity":`يقرأ Load Shedder كم يستهلك الآن.`,"admin.help.load.rated_w":`القدرة المعتادة أثناء التشغيل. تُستخدم كحجمه عند عدم وجود قراءة.`,"admin.help.load.surge_factor":`كم مرة يسحب قدرته المقنّنة عند البدء: 3 للضاغط، 1 للسخّان.`,"admin.help.load.min_times":`يحمي الضواغط.`,"admin.help.load.override_allowed":`يعرض خيارات «إبقاؤه» لهذا الجهاز.`,"admin.help.load.advanced":`اندفاع التشغيل، والحد الأدنى لمدتي التشغيل والفصل، والكيانات المرتبطة، وما إذا كان يمكن للأشخاص إبقاؤه مشغّلًا أو متوقفًا يدويًا.`,"admin.picker.add_entity":`+ إضافة كيان`,"admin.field.load.action_value.set_temperature":`درجة الحرارة`,"admin.field.load.action_value.set_water_temperature":`درجة حرارة الماء`,"admin.field.load.action_value.set_hvac_mode":`وضع التكييف`,"admin.field.load.action_value.set_preset":`الإعداد المسبق`,"admin.field.load.action_value.set_operation_mode":`وضع التشغيل`,"admin.field.load.action_value.set_number":`الرقم`,"admin.field.load.action_value.set_option":`الخيار`,"admin.help.options.margin_w":`يبقى حرًا أسفل كل حد.`,"admin.help.options.battery_floor_pct":`تُفصل الأجهزة قبل أن تنخفض البطارية عن هذا الحد.`,"admin.help.options.nominal_v":`يُستخدم لتحويل الأمبير إلى واط.`,"admin.help.options.house_load.mode":`خيارات أخرى: محسوب من التغذية، أو مجموع الأجهزة المُدارة.`,"admin.help.options.override_durations_min":`تُعرض عندما يُبقي أحدهم جهازًا مشغّلًا يدويًا.`,"admin.help.options.pause_durations_min":`تُعرض عندما يوقف أحدهم الفصل مؤقتًا من لوحة المنزل.`,"admin.help.options.advanced":`التوقيت: الفاصل بين إعادة وصل الأجهزة، ومدة استقرار القراءات، ومتى يُعدّ المستشعر بطيئًا.`,"admin.menu.import":`استيراد الإعدادات`,"admin.menu.import_dirty":`احفظ تغييراتك أو تجاهلها أولًا`,"admin.import.title":`استيراد الإعدادات`,"admin.import.choose.title":`اختيار ملف`,"admin.import.choose.intro":`يستبدل مصادر {site} ومجموعات المدخل ومستويات الأولوية والأحمال وإعدادات الموقع بما في ملف مُصدَّر من Load Shedder. سترى ما سيتغيّر قبل استبدال أي شيء.`,"admin.import.choose.button":`اختيار ملف`,"admin.import.choose.hint":`ملف ‎.json‎ من «تصدير الإعدادات»`,"admin.import.choose.export_line":`للاحتفاظ بنسخة من الإعدادات الحالية، صدّرها أولًا.`,"admin.import.preview.title":`ما الذي سيتغيّر`,"admin.import.another":`اختيار ملف آخر`,"admin.import.group.added":`أُضيف`,"admin.import.group.changed":`تغيّر`,"admin.import.group.removed":`أُزيل`,"admin.import.group.options":`إعدادات الموقع`,"admin.import.kind.source":`مصدر طاقة`,"admin.import.kind.input_group":`مجموعة مدخل`,"admin.import.kind.tier":`مستوى`,"admin.import.kind.load":`حِمل`,"admin.import.other_settings":`إعدادات أخرى`,"admin.import.other_items":`عنصر في الملف`,"admin.import.remove_warning":`إزالة عنصر تحذف جهازه وسجلّ كياناته في Home Assistant.`,"admin.import.note":`العناصر التي لا يغيّرها الملف غير مذكورة. «المراقبة فقط» لا تُؤخذ من الملف أبدًا: يحتفظ الموقع بإعداده الحالي.`,"admin.import.cancel":`إلغاء`,"admin.import.replace":`استبدال إعدادات هذا الموقع`,"admin.import.error.heading":`لا يمكن استيراد هذا الملف`,"admin.import.error.unknown_entities":`هذه الكيانات غير موجودة في Home Assistant: {entities}`,"admin.import.error.id_clash":`بعض عناصره تنتمي بالفعل إلى موقع آخر، {site}: {names}`,"admin.import.error.retyped":`لبعض العناصر في الملف نوع مختلف هنا: {names}`,"admin.import.error.problems.zero":`في الملف {count} مشكلة`,"admin.import.error.problems.one":`في الملف مشكلة واحدة`,"admin.import.error.problems.two":`في الملف مشكلتان`,"admin.import.error.problems.few":`في الملف {count} مشكلات`,"admin.import.error.problems.many":`في الملف {count} مشكلةً`,"admin.import.error.problems.other":`في الملف {count} مشكلة`,"admin.import.error.fix_hint":`أصلحها في الموقع الذي جاء منه الملف ثم صدّره من جديد.`,"admin.import.error.nothing_changed":`لم يتغيّر أي شيء.`,"admin.import.error.not_a_file":`هذا ليس ملف إعدادات من Load Shedder.`,"admin.import.error.newer_version":`هذا الملف من إصدار أحدث من Load Shedder. حدّث Load Shedder أولًا.`,"admin.import.error.failed":`تعذّر فحص الملف: {message}`,"admin.import.confirm.title":`استبدال إعدادات {site}؟`,"admin.import.confirm.body":`{added}، و{changed}، و{removed}.`,"admin.import.confirm.added.zero":`لا عناصر مُضافة`,"admin.import.confirm.added.one":`إضافة عنصر واحد`,"admin.import.confirm.added.two":`إضافة عنصرين`,"admin.import.confirm.added.few":`إضافة {count} عناصر`,"admin.import.confirm.added.many":`إضافة {count} عنصرًا`,"admin.import.confirm.added.other":`إضافة {count} عنصر`,"admin.import.confirm.removed_names.zero":`{names}: يُحذف الجهاز والسجلّ.`,"admin.import.confirm.removed_names.one":`يُحذف جهاز {names} وسجلّه.`,"admin.import.confirm.removed_names.two":`{names}: يُحذف جهازاهما وسجلّهما.`,"admin.import.confirm.removed_names.few":`{names}: تُحذف أجهزتها وسجلّاتها.`,"admin.import.confirm.removed_names.many":`{names}: تُحذف أجهزتها وسجلّاتها.`,"admin.import.confirm.removed_names.other":`{names}: تُحذف أجهزتها وسجلّاتها.`,"admin.import.confirm.undone":`لا يمكن التراجع عن ذلك.`,"admin.import.confirm.replace":`استبدال`,"admin.import.conflict":`تغيّرت إعدادات {site} منذ هذه المعاينة. لم يُستبدل أي شيء.`,"admin.import.preview_again":`معاينة من جديد`,"admin.import.error.replace_failed":`تعذّر استبدال الإعدادات: {message}`,"admin.import.done":`تم استيراد الإعدادات`,"admin.import.confirm.changed.zero":`لا تغييرات`,"admin.import.confirm.changed.one":`تغيير واحد`,"admin.import.confirm.changed.two":`تغييران`,"admin.import.confirm.changed.few":`{count} تغييرات`,"admin.import.confirm.changed.many":`{count} تغييرًا`,"admin.import.confirm.changed.other":`{count} تغيير`,"admin.import.confirm.removed.zero":`لا إزالات`,"admin.import.confirm.removed.one":`إزالة واحدة`,"admin.import.confirm.removed.two":`إزالتان`,"admin.import.confirm.removed.few":`{count} إزالات`,"admin.import.confirm.removed.many":`{count} إزالةً`,"admin.import.confirm.removed.other":`{count} إزالة`,"admin.import.error.lost":`انقطع الاتصال قبل أن يردّ Home Assistant. ربما تم استبدال الإعدادات.`},fr:{"common.not_set_up":`Load Shedder n'est pas configuré`,"common.site_missing":`Le site choisi est introuvable`,"common.several_sites":`Plusieurs sites trouvés. Le premier est affiché ; choisissez-en un dans les réglages de la carte.`,"common.showing_site":`Affichage : {name}.`,"common.error":`L'action a échoué : {message}`,"common.error_generic":`L'action a échoué`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Alimentation`,"supply.runtime":`il reste environ {hours}`,"supply.runtime_none":`il reste moins d'une minute`,"supply.monitor_only":`Observation seule : aucune charge n'est délestée`,"shedding.title":`Délestage`,"shedding.mode":`Mode de délestage`,"shedding.on":`Activé`,"shedding.off":`Désactivé`,"shedding.off_for":`Désactivé {duration}`,"shedding.tiers_off":`Paliers délestés : {n}`,"shedding.status_supply":`Sur {supply}`,"shedding.supply_unknown":`Alimentation indisponible`,"shedding.limit_pct":`{pct} % de la limite`,"shedding.limit_unknown":`Limite inconnue`,"shedding.limit_missing_battery":`La limite de la batterie est inconnue`,"shedding.meter_name":`Charge de l'alimentation`,"shedding.paused_until":`En pause jusqu'à {time}`,"shedding.paused_open":`En pause jusqu'à la réactivation`,"shedding.paused":`En pause`,"shedding.pause_unavailable":`La pause n'est pas disponible pour le moment`,"tiers.title":`Paliers`,"tiers.level":`Palier {level}`,"tiers.state.on":`Alimenté`,"tiers.state.switched_off":`Délesté`,"tiers.state.overload_only":`Seulement en cas de surcharge`,"tiers.state.unknown":`Inconnu`,"tiers.back":`Rétabli dans environ {eta}`,"tiers.order":`· délestés à partir du palier {level}`,"tiers.turned_off_by":`Désactivé par {name} à {time}`,"tiers.turned_off_at":`Désactivé à {time}`,"tiers.devices":`Charges de {name}`,"tiers.switch":`Délester si batterie faible : {name}`,"tiers.refuses":`Restent délestées si nécessaire : {names}`,"tiers.empty_heading":`Load Shedder n'est pas encore configuré`,"tiers.empty_text":`Demandez à la personne qui gère Home Assistant de le configurer.`,"tiers.empty_text_admin":`Ajoutez vos sources d'alimentation, paliers et charges dans le panneau d'administration.`,"tiers.open_admin":`Ouvrir le panneau d'administration`,"state.on":`Allumée`,"state.shed":`Délestée`,"state.restoring":`Rétablissement`,"state.override":`Forçage`,"state.locked_out":`Verrouillée`,"state.unmanaged":`Non gérée`,"state.undetermined":`Indéterminée`,"state.unavailable":`Indisponible`,"load.turn_on_now":`Allumer maintenant`,"load.turn_on_now_named":`Allumer maintenant · {duration}, {name}`,"load.requested":`Demandé…`,"load.state_kept_on":`Maintenue`,"load.state_kept_off":`Maintenue coupée`,"load.cancel":`Annuler`,"load.cancel_named":`Annuler : {name} repasse en automatique`,"load.kept_on_until":`Maintenue jusqu'à {time}`,"load.override_unavailable":`Forçage indisponible`,"override.automatic":`Automatique`,"override.keep_on":`Garder allumée {duration}`,"override.keep_off":`Garder éteinte`,"generator.start":`Démarrer le groupe électrogène`,"generator.stop":`Arrêter le groupe électrogène`,"generator.state.idle":`À l'arrêt`,"generator.state.start_requested":`Démarrage demandé`,"generator.state.starting":`Démarrage`,"generator.state.running":`En marche`,"generator.state.cooldown":`Refroidissement`,"generator.state.failed":`En échec`,"generator.state.unavailable":`Indisponible`,"banner.connection_lost":`Connexion perdue`,"banner.reload_needed":`L'intégration a été mise à jour. Rechargez cette page.`,"banner.reload":`Recharger`,"panel.site":`Site`,"panel.admin":`Administration`,"panel.title_site":`Load Shedder · {site}`,"panel.menu":`Menu`,"panel.connecting":`Connexion aux mises à jour en direct…`,"card.site":`Site`,"card.title":`Titre`,"card.show_generators":`Afficher les groupes électrogènes`,"card.show_pause":`Afficher la commande de pause`,"card.show_tiers":`Afficher les paliers`,"admin.site":`Site`,"admin.sites_empty":`Aucun site configuré`,"admin.not_admin":`Ce panneau est réservé aux administrateurs`,"admin.title":`Load Shedder`,"admin.nav.overview":`Vue d'ensemble`,"admin.nav.activity":`Activité`,"admin.nav.back":`Retour`,"admin.nav.set_up":`À configurer`,"admin.section.sources.intro":`D'où la maison tire son énergie, et les entrées que les sources partagent.`,"admin.section.tiers.intro":`Groupes d'appareils délestés ensemble, dans l'ordre.`,"admin.section.loads.intro":`Les appareils que Load Shedder déleste, par palier.`,"admin.section.options.intro":`Paramètres de l'ensemble du site.`,"admin.menu.more":`Plus d'actions`,"admin.menu.export":`Exporter les paramètres`,"admin.menu.release_all":`Rétablir tous les appareils délestés`,"admin.check.supply":`Alimentation`,"admin.check.tier":`Palier de priorité`,"admin.check.guard":`Protection contre la surcharge`,"admin.check.restore":`Rétablissement`,"admin.check.lockout":`Verrouillage`,"admin.check.override":`Forçage`,"admin.check.release":`Levée du délestage`,"admin.check.monitor_only":`Observation seule`,"admin.result.ok":`OK`,"admin.result.blocks":`Bloque`,"admin.result.info":`Remarque`,"admin.why.title":`Pourquoi maintenant`,"admin.why.eta":`Prévu {time}`,"admin.source.title":`Sources`,"admin.source.starting":`Démarrage`,"admin.action.release_all":`Rétablir tout`,"admin.action.cancel_release":`Annuler le rétablissement`,"admin.action.monitor_only_on":`Activer l'observation seule`,"admin.action.monitor_only_off":`Désactiver l'observation seule`,"admin.action.clear_lockout":`Lever le verrouillage`,"admin.action.clear_failed_start":`Effacer l'échec de démarrage`,"admin.action.confirm":`Confirmer`,"admin.action.cancel":`Annuler`,"admin.confirm.release_all":`Rétablir toutes les charges délestées ? Elles sont rétablies l'une après l'autre et l'alimentation peut être en surcharge.`,"admin.confirm.monitor_only_on":`Activer l'observation seule ? Rien n'est commuté tant que vous ne la désactivez pas.`,"admin.confirm.monitor_only_off":`Désactiver l'observation seule ? Les charges sont de nouveau commutées.`,"admin.banner.removed":`Ce site a été supprimé. Choisissez un autre site.`,"admin.banner.site_not_loaded":`Le site demandé n'est pas chargé. Le premier site est affiché à la place.`,"admin.banner.render_error":`Cette vue n'a pas pu être affichée. Utilisez plutôt les actions load_shedder.* des outils de développement.`,"admin.empty.sources":`Aucune source`,"admin.empty.tiers":`Aucun palier`,"admin.empty.checks":`Aucune vérification`,"admin.trace.filter.all":`Tout`,"admin.trace.filter.applied":`Terminé`,"admin.trace.filter.would":`Aurait été appliqué`,"admin.trace.filter.refused":`Refusé`,"admin.trace.filter.failed":`En échec`,"admin.export.title":`Exporter la configuration`,"admin.export.failed":`L'export a échoué : {message}`,"admin.supply.candidates":`Candidats : {names}`,"admin.supply.evidence":`Indices : {text}`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.over_target":`Au-dessus de la cible`,"admin.source.over_cap":`Au-dessus de la limite active`,"admin.tier.level":`Niveau {level}`,"admin.load.tier_missing":`Palier introuvable`,"admin.load.why_toggle":`Pourquoi maintenant : {name}`,"admin.trace.filter_target":`Appareil ou source`,"admin.trace.filter_outcome":`Résultat`,"admin.trace.target_removed":`Appareil ou source supprimé`,"admin.trace.show_forget":`Afficher les entrées internes`,"admin.trace.action.shed":`{target} délesté`,"admin.trace.action.restore":`{target} rétabli`,"admin.trace.action.gen_start":`{target} démarré`,"admin.trace.action.gen_stop":`{target} arrêté`,"admin.trace.action.forget":`{target} : état oublié`,"admin.trace.action.tier_off":`{target} : délestage désactivé`,"admin.trace.action.tier_on":`{target} : délestage réactivé`,"admin.trace.action.floor_reset":`{target} : seuil bas de la batterie réinitialisé`,"admin.section.activity.intro":`Ce que Load Shedder a fait, et pourquoi. Les plus récents d'abord.`,"admin.trace.day.today":`Aujourd'hui`,"admin.trace.day.yesterday":`Hier`,"admin.trace.empty.nothing.title":`Aucune activité pour l'instant`,"admin.trace.empty.nothing.text":`Les décisions s'affichent ici dès que Load Shedder agit ou agirait. L'observation seule enregistre ce qu'il aurait fait.`,"admin.trace.empty.none.title":`Rien ne correspond à ces filtres`,"admin.trace.empty.none.text":`Modifiez les filtres pour voir plus de ce que Load Shedder a fait.`,"admin.trace.show_all":`Tout afficher`,"admin.confirm.title":`Confirmation`,"admin.sites_loading":`Chargement des sites…`,"admin.field.not_a_number":`Saisissez un nombre.`,"admin.field.not_a_time":`Saisissez une heure, par exemple 22:00.`,"admin.field.remove_value":`Retirer {value}`,"admin.field.add_value":`Ajouter`,"admin.field.none":`Non défini`,"admin.field.choose":`Choisir`,"admin.picker.search":`Rechercher par nom ou identifiant d'entité`,"admin.picker.choose":`Choisir un capteur`,"admin.picker.no_match":`Aucune entité correspondante.`,"admin.picker.narrow":`Saisissez pour affiner la liste`,"admin.picker.used_by":`Utilisé par {name}`,"admin.picker.missing":`Introuvable`,"admin.picker.remove":`Retirer {name}`,"admin.picker.add":`+ Ajouter`,"admin.picker.add_sensor":`+ Ajouter un capteur`,"admin.live.unavailable":`Indisponible`,"admin.error.action_required":`Choisissez ce qu'il faut faire lors du délestage de cette charge.`,"admin.error.allowed_sources_required":`Choisissez au moins une source.`,"admin.error.band_hysteresis":`«\xA0Rétablir au-dessus de\xA0» doit être supérieur à «\xA0Délester sous\xA0».`,"admin.error.band_incomplete":`Saisissez les deux valeurs ou aucune.`,"admin.error.battery_exists":`Le site a déjà une batterie.`,"admin.error.battery_level_required":`Choisissez un capteur d'état de charge ou un capteur de tension.`,"admin.error.cap_required":`Saisissez un courant maximal ou une puissance maximale.`,"admin.error.entity_in_use":`Une autre charge gère déjà cette entité.`,"admin.error.evidence_required":`Choisissez au moins un capteur qui indique si l'alimentation est présente\xA0: capteur de puissance, de courant ou de tension, capteur marche/arrêt ou capteur de statut.`,"admin.error.hold_needs_switch":`Le mode «\xA0Maintien\xA0» nécessite une sortie de type interrupteur ou entrée logique. Choisissez-en une, ou passez en mode «\xA0Impulsion\xA0».`,"admin.error.house_load_entity_required":`Choisissez le capteur de consommation de la maison.`,"admin.error.invalid_duration":`Saisissez un nombre entier de minutes supérieur à 0.`,"admin.error.invalid_format":`Cette valeur n'est pas valide.`,"admin.error.invalid_position_map":`Associez chaque état à l'un des membres.`,"admin.error.invalid_state_map":`Utilisez uniquement connected, running, starting ou off comme valeurs, dans une liste de paires état\xA0: valeur.`,"admin.error.level_in_use":`Un autre palier a déjà ce niveau.`,"admin.error.member_in_other_group":`Une source ne peut être que dans un seul groupe.`,"admin.error.members_required":`Choisissez au moins deux sources.`,"admin.error.min_v_above_nominal":`La tension minimale ne doit pas dépasser la tension nominale.`,"admin.error.name_required":`Saisissez un nom.`,"admin.error.not_power_sensor":`Choisissez un capteur qui mesure la puissance en W, kW ou MW.`,"admin.error.out_of_range":`En dehors de la plage autorisée.`,"admin.error.out_of_range_between":`Saisissez une valeur de {min} à {max}{unit}.`,"admin.error.out_of_range_min":`Saisissez une valeur d'au moins {min}{unit}.`,"admin.error.preferred_required":`Choisissez la source préférée parmi les membres.`,"admin.error.preset_needs_percent":`Les préréglages sont en pourcentage. Saisissez vous-même les tensions pour une batterie mesurée en volts.`,"admin.error.rated_required":`Saisissez la puissance nominale, supérieure à 0\xA0W.`,"admin.error.role_taken":`Ce capteur a le même rôle qu'un autre capteur choisi. Choisissez un seul capteur par rôle.`,"admin.error.sensor_unusable":`Ce capteur ne peut pas être utilisé ici. Choisissez un capteur de puissance, de courant ou de tension, un capteur marche/arrêt ou un capteur de statut.`,"admin.error.threshold_required":`Un capteur de tension nécessite un seuil.`,"admin.error.tier_missing":`Ce palier n'existe plus.`,"admin.error.tolerant_incomplete":`Une limite tolérante nécessite la surcharge admise et la durée pendant laquelle elle est admise.`,"admin.error.value_required":`Choisissez une valeur.`,"admin.error.unknown":`Problème : {code}`,"admin.settings.advanced":`Avancé`,"admin.settings.topic.options.house_load":`Consommation de la maison`,"admin.settings.topic.options.limits":`Limites`,"admin.settings.topic.options.choices":`Choix proposés aux personnes`,"admin.settings.topic.options.notifications":`Notifications`,"admin.settings.topic.options.advanced":`Avancé`,"admin.settings.topic.tier.tier":`Palier de priorité`,"admin.settings.topic.tier.advanced":`Avancé`,"admin.settings.topic.load.target":`Appareil`,"admin.settings.topic.load.action":`Quand il est délesté`,"admin.settings.topic.load.power":`Puissance`,"admin.settings.topic.load.advanced":`Avancé`,"admin.field.options.margin_w":`Marge de sécurité`,"admin.field.options.nominal_v":`Tension secteur`,"admin.field.options.battery_floor_pct":`Seuil bas de la batterie`,"admin.field.options.notify_targets":`Envoyer les alertes à`,"admin.field.options.override_durations_min":`Garder allumé pendant`,"admin.field.options.pause_durations_min":`Mettre en pause pendant`,"admin.field.options.house_load.mode":`Comment Load Shedder la connaît`,"admin.field.options.house_load.entity_id":`Capteur de puissance de la maison`,"admin.field.options.restore_gap_s":`Délai entre deux rétablissements`,"admin.field.options.settle_s":`Attendre la stabilisation des mesures`,"admin.field.options.slow_sensor_warn_s":`Avertir quand un capteur est plus lent que`,"admin.field.options.notify_rate_limit_s":`Au plus une alerte de chaque type toutes les`,"admin.field.tier.name":`Nom`,"admin.field.tier.allowed_sources":`Fonctionne sur`,"admin.field.tier.preset":`Préréglage`,"admin.field.tier.shed_below":`Délester sous`,"admin.field.tier.restore_above":`Rétablir au-dessus de`,"admin.field.tier.band_applies_on":`Compte pendant l'alimentation par`,"admin.field.tier.permission_entity":`Uniquement quand ceci est actif`,"admin.field.tier.surplus_min_w":`Surplus solaire minimal`,"admin.field.tier.stale_policy":`Quand les mesures sont trop anciennes`,"admin.field.load.name":`Nom`,"admin.field.load.entity_id":`Appareil à commander`,"admin.field.load.tier_id":`Palier`,"admin.field.load.order":`Ordre de délestage dans son palier`,"admin.field.load.action":`Ce que fait Load Shedder`,"admin.field.load.power_entity":`Capteur de puissance`,"admin.field.load.current_entity":`Capteur de courant`,"admin.field.load.rated_w":`Puissance nominale`,"admin.field.load.surge_factor":`Pointe au démarrage`,"admin.field.load.min_on_s":`Reste allumé au moins`,"admin.field.load.min_off_s":`Reste éteint au moins`,"admin.field.load.related_entities":`Entités associées`,"admin.field.load.override_allowed":`On peut le maintenir allumé ou éteint à la main`,"admin.field.choice.house_load_mode.none":`Non utilisée`,"admin.field.choice.house_load_mode.measured":`Mesurée par un capteur`,"admin.field.choice.house_load_mode.derived":`Déduite de l'alimentation`,"admin.field.choice.house_load_mode.sum_of_loads":`Somme des charges gérées`,"admin.field.choice.stale_policy.hold":`Laisser les appareils en l'état`,"admin.field.choice.stale_policy.shed":`Délester les appareils`,"admin.field.choice.tier_preset.none":`Aucun préréglage`,"admin.field.choice.tier_preset.conservative":`Prudent (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Équilibré (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Agressif (45 / 60)`,"admin.field.choice.tier_preset.custom":`Personnalisé`,"admin.field.choice.shed_action.turn_off":`Éteindre`,"admin.field.choice.shed_action.set_hvac_mode":`Régler le mode CVC`,"admin.field.choice.shed_action.set_preset":`Régler le préréglage`,"admin.field.choice.shed_action.set_temperature":`Régler la température`,"admin.field.choice.shed_action.set_operation_mode":`Régler le mode de fonctionnement`,"admin.field.choice.shed_action.set_water_temperature":`Régler la température de l'eau`,"admin.field.choice.shed_action.set_number":`Régler le nombre`,"admin.field.choice.shed_action.set_option":`Sélectionner une option`,"admin.settings.allow_battery_hint":`Cela ne compte que si {name} peut fonctionner sur batterie.`,"admin.settings.allow_battery":`Autoriser la batterie`,"admin.settings.action_value":`Valeur`,"admin.settings.section.options":`Paramètres du site`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Groupes d'entrée`,"admin.settings.section.tiers":`Paliers`,"admin.settings.section.loads":`Charges`,"admin.settings.add_load":`+ Ajouter une charge`,"admin.settings.remove":`Supprimer`,"admin.settings.open_in_ha":`Ouvrir dans Home Assistant`,"admin.settings.move_up":`Monter {name}`,"admin.settings.move_down":`Descendre {name}`,"admin.settings.drag":`Glisser pour réordonner`,"admin.settings.moved":`{name} déplacé à la position {position}`,"admin.settings.remove_tier_title":`Supprimer le palier {name} ? Il contient encore des charges.`,"admin.settings.move_loads_to":`Déplacer ses charges vers`,"admin.settings.remove_loads_too":`Les supprimer aussi`,"admin.settings.action_reset":`La cible a changé, l'action de délestage a donc été réinitialisée.`,"admin.settings.remove_source_title":`Supprimer la source {name} ? Elle est encore utilisée.`,"admin.settings.take_out_of_them":`La supprimer et la retirer de ceux-ci`,"admin.settings.used_by_tiers":`Autorisée dans les paliers : {names}`,"admin.settings.used_by_groups":`Membre des groupes d'entrée : {names}`,"admin.settings.remove_group_too":`Supprimer aussi le groupe d'entrée {name}, qui n'aurait plus qu'une source`,"admin.settings.new_tier":`Nouveau palier`,"admin.settings.new_load":`Nouvelle charge`,"admin.settings.state_map.state":`État {state}`,"admin.settings.state_map.unmapped":`Non associé`,"admin.settings.state_map.title":`Ce que signifie chaque état de {name}`,"admin.settings.state_map.help":`Les états laissés sur « Non associé » sont traités comme inconnus.`,"admin.settings.work_out_roles":`Déterminer les rôles`,"admin.settings.reverse_direction":`Inverser le sens`,"admin.settings.roles_stale":`Capteurs modifiés — déterminez à nouveau les rôles`,"admin.settings.role.flow":`flux de puissance`,"admin.settings.role.line_live":`présence de tension sur la ligne (marche/arrêt)`,"admin.settings.role.status":`statut`,"admin.settings.role.hint":`indice`,"admin.settings.role.line_voltage":`tension de ligne (indique que la ligne est sous tension)`,"admin.settings.role.voltage":`tension (conversion entre watts et ampères)`,"admin.settings.role.current":`courant`,"admin.settings.role.soc":`état de charge`,"admin.settings.role.battery_voltage":`tension de la batterie`,"admin.settings.role.battery_power":`puissance de la batterie`,"admin.settings.role.capacity":`capacité`,"admin.settings.role.solar":`puissance solaire`,"admin.settings.role_short.flow":`puissance fournie`,"admin.settings.role_short.line_live":`indique qu'il est sous tension`,"admin.settings.role_short.line_live_generator":`indique qu'il fonctionne`,"admin.settings.role_short.line_voltage":`indique qu'il est sous tension`,"admin.settings.role_short.line_voltage_generator":`indique qu'il fonctionne`,"admin.settings.role_short.status":`son statut`,"admin.settings.role_short.hint":`un indice`,"admin.settings.role_short.voltage":`tension`,"admin.settings.role_short.current":`courant`,"admin.settings.role_short.soc":`charge`,"admin.settings.role_short.battery_voltage":`tension de la batterie`,"admin.settings.role_short.battery_power":`puissance de la batterie`,"admin.settings.role_short.capacity":`capacité`,"admin.settings.role_short.solar":`puissance solaire`,"admin.settings.note.battery_voltage_dropped":`Le capteur de tension de la batterie est ignoré car un capteur d'état de charge a été choisi.`,"admin.settings.note.cannot_tell_apart":`Load Shedder ne peut pas distinguer les deux sources sans capteur propre à chacune ; tant que l'entrée est sous tension, il applique la limite la plus basse.`,"admin.settings.note.slow_sensor":`Ce capteur se met à jour lentement, une limite stricte peut donc réagir trop tard. Si l'onduleur impose lui-même la limite, réglez-le sous Limite du disjoncteur ; sinon choisissez un capteur de flux plus rapide.`,"admin.settings.suggest_failed":`Impossible de rechercher cette cible. Choisissez-la à nouveau quand l'entité existera.`,"admin.settings.changes_region":`Modifications non enregistrées`,"admin.settings.count":`{count} modifications`,"admin.settings.count_one":`1 modification`,"admin.settings.problem_count":`{count} problèmes`,"admin.settings.problem_count_one":`1 problème`,"admin.settings.show":`Afficher`,"admin.settings.discard":`Abandonner`,"admin.settings.save":`Enregistrer`,"admin.settings.saving":`Enregistrement…`,"admin.settings.conflict":`Ce site a été modifié ailleurs : vos modifications ne peuvent pas être enregistrées par-dessus. Concerné :`,"admin.settings.reload":`Recharger`,"admin.settings.keep_editing":`Garder mes modifications pour l'instant`,"admin.settings.discard_confirm":`Abandonner toutes vos modifications non enregistrées ?`,"admin.settings.leave_confirm":`Vos modifications non enregistrées restent dans cet onglet du navigateur. Quitter cette page ?`,"admin.settings.remove_warning":`La suppression efface les appareils, les entités et l'historique de ces éléments :`,"admin.settings.earlier_problems":`Ce site a des problèmes enregistrés auparavant. Corrigez-les pour enregistrer.`,"admin.settings.restore":`Vous avez des modifications non enregistrées dans cet onglet du navigateur.`,"admin.settings.restore_action":`Restaurer`,"admin.settings.restore_stale":`Vos anciennes modifications non enregistrées ne correspondent plus à ce site et ont été abandonnées.`,"admin.settings.save_failed":`L'enregistrement a échoué ; rien n'a été modifié`,"admin.settings.not_back":`Le site n'est pas revenu après l'enregistrement (état : {state}). Vérifiez-le dans Home Assistant.`,"admin.settings.not_loaded":`Ce site n'est pas chargé pour le moment. Vos modifications sont conservées.`,"admin.settings.load_failed":`Le site n'a pas pu être lu. Nouvelle tentative…`,"admin.settings.reloading":`Enregistré. Rechargement du site…`,"admin.settings.loading":`Chargement du site…`,"admin.settings.entry_state.loaded":`Chargé`,"admin.settings.entry_state.setup_in_progress":`Configuration en cours`,"admin.settings.entry_state.setup_error":`Échec de la configuration`,"admin.settings.entry_state.setup_retry":`Nouvelle tentative en attente`,"admin.settings.entry_state.not_loaded":`Non chargé`,"admin.settings.entry_state.failed_unload":`Échec du déchargement`,"admin.settings.entry_state.migration_error":`Échec de la migration`,"admin.settings.entry_state.unload_in_progress":`Déchargement en cours`,"admin.settings.topic.source.sensors":`Nom et capteurs`,"admin.settings.topic.source.limit":`Limite du disjoncteur`,"admin.settings.topic.source.generator":`Contrôle du groupe électrogène`,"admin.settings.topic.source.advanced":`Avancé`,"admin.settings.sub.how_it_starts":`Comment il démarre`,"admin.settings.sub.when_to_run":`Quand le lancer`,"admin.settings.more.limits":`Autres réglages de limite`,"admin.settings.more.quiet":`Heures calmes`,"admin.settings.more.runtimes":`Durées de marche et contrôle des défaillances`,"admin.settings.more.input_sensors":`Capteurs d'entrée et de position`,"admin.settings.gate.generator":`Load Shedder démarre et arrête le groupe électrogène`,"admin.settings.gate.generator_off":`Désactivé : vous le démarrez vous-même. Activez pour choisir l'interrupteur qui le démarre, et quand.`,"admin.placeholder.no_limit":`Sans limite`,"admin.help.source.group":`Choisissez l'autre source si les deux alimentent la maison par la même entrée de l'onduleur.`,"admin.help.source.sensors_grid":`Load Shedder lit ces capteurs pour savoir si le réseau est présent et quelle puissance il fournit.`,"admin.help.input_group.members":`Sources qui alimentent la maison par cette même entrée d'onduleur.`,"admin.help.input_group.mode":`Automatique : un inverseur de source choisit la source de lui-même.`,"admin.help.input_group.preferred":`La source que l'inverseur choisit quand les deux sont présentes.`,"admin.help.source.sensors_generator":`Load Shedder lit ces capteurs pour savoir si le groupe électrogène tourne et quelle puissance il fournit.`,"admin.help.source.sensors_solar":`Load Shedder utilise la production solaire pour garder des appareils allumés quand il y a un excédent.`,"admin.help.source.advanced":`Réglage du flux de puissance, de la présence de ligne et de la tension, et sens de chaque état d'un capteur d'état.`,"admin.help.source.cap.target_pct":`Load Shedder commence à délester au-dessus de {pct} % du disjoncteur : {amps} A ici.`,"admin.help.source.cap.inverter_limit_entity":`Un capteur qui indique le courant que l'onduleur autorise depuis cette source.`,"admin.help.source.cap.profile":`Certains disjoncteurs tiennent une petite surcharge un moment. Load Shedder attend alors avant de délester.`,"admin.help.source.generator.output_mode":`Maintien : l'interrupteur reste activé tant que le groupe doit tourner. Impulsion : un appui court le démarre et un autre l'arrête.`,"admin.help.source.generator.warmup_s":`Load Shedder attend ce délai après le démarrage avant de compter sur sa puissance.`,"admin.help.source.generator.household_may_start":`Affiche Démarrer et Arrêter pour ce groupe électrogène sur le panneau des habitants.`,"admin.help.source.voltage.min_v":`En dessous, la ligne est considérée comme hors tension.`,"admin.settings.topic.input_group.members":`Nom et sources`,"admin.settings.topic.input_group.mode":`Comment l'entrée commute`,"admin.field.source.name":`Nom`,"admin.field.source.sensors":`Capteurs`,"admin.field.source.group":`Partage une entrée d'onduleur avec`,"admin.field.source.cap.max_current_a":`Calibre du disjoncteur`,"admin.field.source.cap.max_power_w":`Puissance maximale`,"admin.field.source.cap.target_pct":`Rester sous`,"admin.field.source.cap.profile":`Quand la limite est dépassée`,"admin.field.source.cap.tolerant_over_pct":`Surcharge admise`,"admin.field.source.cap.tolerant_duration_s":`Jusqu'à`,"admin.field.source.cap.inverter_enforced":`L'onduleur limite ce qu'il tire de cette source`,"admin.field.source.cap.inverter_limit_entity":`Limite de l'onduleur pour cette source (facultatif)`,"admin.field.source.generator.output_entity":`Interrupteur de démarrage`,"admin.field.source.generator.output_mode":`Fonctionnement de l'interrupteur`,"admin.field.source.generator.starting":`Capteur de démarrage`,"admin.field.source.generator.starting.state_map":`États du capteur de démarrage`,"admin.field.source.generator.warmup_s":`Montée en température`,"admin.field.source.generator.start_soc_below":`Démarrer quand la batterie est sous`,"admin.field.source.generator.start_load_above_w":`Démarrer quand la consommation dépasse`,"admin.field.source.generator.start_permission_entity":`Autorisation de démarrage`,"admin.field.source.generator.stop_soc_above":`Arrêter quand la batterie est au-dessus de`,"admin.field.source.generator.stop_load_below_w":`Arrêter quand la consommation est sous`,"admin.field.source.generator.stop_when_source_available":`Arrêter au retour de cette source`,"admin.field.source.generator.quiet_start":`Heures calmes de`,"admin.field.source.generator.quiet_end":`Heures calmes jusqu'à`,"admin.field.source.generator.quiet_start_soc_below":`Heures calmes : démarrer quand la batterie est sous`,"admin.field.source.generator.quiet_start_load_above_w":`Heures calmes : démarrer quand la consommation dépasse`,"admin.field.source.generator.min_run_s":`Durée de marche minimale`,"admin.field.source.generator.max_run_s":`Durée de marche maximale`,"admin.field.source.generator.cooldown_s":`Refroidissement`,"admin.field.source.generator.rest_s":`Repos`,"admin.field.source.generator.fail_start_s":`Échec de démarrage après`,"admin.field.source.generator.fail_stop_s":`Échec d'arrêt après`,"admin.field.source.generator.household_may_start":`Les habitants peuvent le démarrer`,"admin.field.source.flow.threshold":`Seuil du flux de puissance`,"admin.field.source.flow.sign":`Sens du flux de puissance`,"admin.field.source.flow.max_age_s":`Âge maximal du flux de puissance`,"admin.field.source.evidence:line_live.threshold":`Seuil de présence de la ligne`,"admin.field.source.evidence:line_live.on_states":`États de présence de la ligne`,"admin.field.source.evidence:line_live.max_age_s":`Âge maximal de la présence de la ligne`,"admin.field.source.evidence:hint.entity_id":`Capteur indice`,"admin.field.source.evidence:status.state_map":`États du capteur de statut`,"admin.field.source.evidence:hint.state_map":`États du capteur indice`,"admin.field.source.voltage.nominal_v":`Tension nominale`,"admin.field.source.voltage.min_v":`Tension minimale`,"admin.field.source.voltage.pf_estimate":`Facteur de puissance`,"admin.field.source.battery.power_sign":`Sens de la puissance`,"admin.field.source.battery.capacity_kwh":`Capacité`,"admin.field.source.battery.inverter_output_entity":`Capteur de puissance de sortie (facultatif)`,"admin.field.input_group.name":`Nom`,"admin.field.input_group.members":`Sources`,"admin.field.input_group.add_source":`+ Ajouter une source`,"admin.field.input_group.mode":`Comment l'entrée commute`,"admin.field.input_group.input_present.entity_id":`Capteur d'entrée`,"admin.field.input_group.input_present.threshold":`Seuil`,"admin.field.input_group.input_present.on_states":`États « actif »`,"admin.field.input_group.input_present.max_age_s":`Âge maximal`,"admin.field.input_group.preferred":`Source préférée`,"admin.field.input_group.position.entity_id":`Capteur de position`,"admin.field.choice.cap_profile.strict":`Agir immédiatement`,"admin.field.choice.cap_profile.tolerant":`Tolérer une courte surcharge`,"admin.field.choice.output_mode.hold":`Maintien`,"admin.field.choice.output_mode.pulse":`Impulsion`,"admin.field.choice.sign.normal":`Normal`,"admin.field.choice.sign.reversed":`Inversé`,"admin.field.choice.group_mode.manual":`À la main`,"admin.field.choice.group_mode.ats":`Commutation automatique`,"admin.field.choice.status_value.connected":`Connecté`,"admin.field.choice.status_value.running":`En marche`,"admin.field.choice.status_value.starting":`Démarrage`,"admin.field.choice.status_value.off":`Arrêté`,"admin.settings.add_source":`+ Ajouter une source d'énergie`,"admin.settings.source_kind":`Quel type de source d'énergie ?`,"admin.field.choice.source_kind.grid":`Réseau`,"admin.field.choice.source_kind.generator":`Groupe électrogène`,"admin.field.choice.source_kind.battery":`Batterie`,"admin.field.choice.source_kind.solar":`Solaire`,"admin.settings.breaker_size":`Calibre du disjoncteur`,"admin.settings.sensors_help":`Préremplis avec les capteurs qui semblent appartenir à cette source. Load Shedder détermine ce que chacun lui indique.`,"admin.settings.breaker_help":`Les autres réglages de limite se trouvent sur la page de la source une fois celle-ci ajoutée.`,"admin.settings.generator_later":`Vous pouvez l'activer maintenant ou plus tard depuis sa page.`,"admin.settings.shares_input_with":`Partage une entrée de l'onduleur avec`,"admin.settings.shares_none":`Ne partage pas`,"admin.settings.input_sensor":`Capteur qui indique que l'entrée partagée est sous tension`,"admin.settings.position_map":`Quelle source est connectée dans chaque état`,"admin.settings.use_map":`Utiliser cette correspondance`,"admin.settings.working":`Détermination des rôles…`,"admin.settings.add_to_changes":`Ajouter aux modifications`,"admin.settings.new_source":`Nouvelle source d'énergie`,"admin.settings.new_group":`Nouveau groupe d'entrée`,"admin.error.infer_failed":`Load Shedder n'a pas pu le déterminer. Réessayez.`,"admin.error.other_source_edited":`{name} a des modifications non enregistrées : enregistrez-les ou annulez-les d'abord.`,"admin.settings.add_group":`+ Ajouter un groupe d'entrée`,"admin.settings.shared.none":`Ne partage pas d'entrée`,"admin.settings.shared.join":`Rejoindre {name}`,"admin.settings.shared.form":`Partager avec {name}`,"admin.settings.group_must_go":`Quitter le groupe n'y laisse qu'une source : le groupe doit donc être supprimé aussi.`,"admin.settings.remove_group":`Supprimer le groupe`,"admin.settings.position_sensor":`Capteur qui indique quelle source est connectée`,"admin.setup.title":`Terminer la configuration`,"admin.setup.count":`· {done} sur {total} terminées`,"admin.setup.step_sources":`Ajouter des sources d'énergie`,"admin.setup.step_problems":`Corriger les problèmes`,"admin.setup.step_tiers":`Créer des paliers`,"admin.setup.step_loads":`Ajouter des charges`,"admin.setup.step_monitor":`Désactiver l'observation seule`,"admin.setup.about_sources":`d'où la maison tire son énergie`,"admin.setup.about_tiers":`groupes qui sont délestés ensemble`,"admin.setup.about_loads":`les appareils que Load Shedder commute`,"admin.setup.about_monitor":`laisser Load Shedder commuter les appareils`,"admin.setup.sources_count":`Sources : {n}`,"admin.setup.fix":`Corriger`,"admin.setup.fix_item":`Corriger {name}`,"admin.setup.start":`Commencer`,"admin.setup.turn_off":`Désactiver`,"admin.power.title":`Puissance actuelle`,"admin.power.w":`{value} W`,"admin.power.kw":`{value} kW`,"admin.power.v":`{value} V`,"admin.power.unknown":`Impossible de savoir quelle source alimente la maison`,"admin.power.a":`{value} A`,"admin.power.of.grid":`{used} sur les {size} du réseau`,"admin.power.of.generator":`{used} sur les {size} du groupe électrogène`,"admin.power.of.inverter":`{used} sur les {size} de l'onduleur`,"admin.power.mark":`Coupe des appareils à partir de {target}`,"admin.power.over":`Limite dépassée · coupe des appareils à partir de {target}`,"admin.power.limit_fallback":`{sensor} ne renvoie pas de valeur. La valeur saisie ({size}) est utilisée.`,"admin.power.limit_none":`Aucune limite d'onduleur : Load Shedder ne peut pas protéger votre onduleur contre la surcharge.`,"admin.power.limit_unknown":`Limite de l'onduleur inconnue : {sensor} ne renvoie pas de valeur. Load Shedder ne peut pas protéger votre onduleur tant que ce n'est pas le cas.`,"admin.power.open":`Ouvrir`,"admin.shedding.title":`Délestage`,"admin.shedding.none":`Rien n'est délesté`,"admin.shedding.switched_off":`Appareils délestés : {n}`,"admin.shedding.monitor_only":`Observation seule`,"admin.status.monitor_only":`observation seule`,"admin.setup.start_step":`Commencer : {step}`,"admin.setup.turn_off_monitor":`Désactiver l'observation seule`,"admin.source.cant_tell":`Impossible de le savoir : aucun capteur ne l'indique`,"admin.source.not_live":`Inactive`,"admin.source.live":`Active`,"admin.source.problem":`Problème`,"admin.battery.percent":`{soc} %`,"admin.generator.start":`Démarrer`,"admin.generator.stop":`Arrêter`,"admin.generator.start_named":`Démarrer {name}`,"admin.generator.stop_named":`Arrêter {name}`,"admin.action.clear_failed_start_named":`Effacer l'échec de démarrage : {name}`,"admin.action.clear_lockout_named":`Lever le verrouillage : {name}`,"admin.load.back_in":`de retour dans environ {eta}`,"admin.load.why":`Pourquoi`,"admin.tiers.title":`Paliers et charges`,"admin.tiers.create":`Créer un palier`,"admin.details.title":`Détails`,"admin.details.subtitle":`Comment Load Shedder a décidé`,"admin.details.supply_value":`{source} : {evidence}`,"admin.details.also_possible":`Aussi possible`,"admin.details.none":`Aucune`,"admin.details.room":`Puissance disponible de {name}`,"admin.details.room_left":`{room} restants`,"admin.details.room_target":`{room} restants avant la cible de {target}`,"admin.details.battery":`Batterie`,"admin.details.readings":`Mise à jour des mesures`,"admin.details.every_min":`environ toutes les {n} min`,"admin.details.every_s":`environ toutes les {n} s`,"admin.details.limit":`Limite active : {value}`,"admin.supply.removed":`Appareil ou source supprimé`,"admin.details.room_over":`dépassement de {room}`,"admin.details.room_over_target":`dépassement de {room} au-delà de la cible de {target}`,"admin.row.sensors.one":`{count} capteur`,"admin.row.sensors.other":`{count} capteurs`,"admin.row.devices.one":`{count} appareil`,"admin.row.devices.other":`{count} appareils`,"admin.row.band":`Délesté sous {shed} {unit} de batterie, rétabli au-dessus de {restore} {unit}`,"admin.row.runs_on":`alimenté par {names}`,"admin.row.no_sources":`Aucune source pour l'instant`,"admin.row.no_device":`Aucun appareil choisi pour l'instant`,"admin.sources.title":`Sources d'énergie`,"admin.sources.groups_line":`Sources qui alimentent la maison par la même entrée d'onduleur.`,"admin.sources.empty.title":`Aucune source d'énergie pour l'instant`,"admin.sources.empty.text":`Ajoutez le réseau, un groupe électrogène, une batterie ou le solaire pour que Load Shedder sache ce qui alimente la maison.`,"admin.sources.problem":`{name} :`,"admin.row.changed":`Modifié`,"admin.row.will_be_removed":`Sera supprimé`,"admin.row.problems.one":`Problème`,"admin.row.problems.other":`{count} problèmes`,"admin.row.undo":`Annuler la suppression`,"admin.tiers.empty.title":`Aucun palier pour l'instant`,"admin.tiers.empty.text":`Un palier est un groupe d'appareils délestés ensemble par Load Shedder. Créez-en un pour commencer.`,"admin.tiers.add":`+ Créer un palier`,"admin.loads.empty.title":`Aucune charge pour l'instant`,"admin.loads.empty.text":`Ajoutez les appareils que Load Shedder peut délester.`,"admin.loads.no_tier.title":`Créez d'abord un palier`,"admin.loads.no_tier.text":`Chaque charge appartient à un palier : c'est le palier qui décide quand elle est délestée.`,"admin.loads.go_tiers":`Aller aux paliers`,"admin.item.menu_label":`Autres actions pour {name}`,"admin.item.revert.source":`Annuler les modifications de cette source`,"admin.item.revert.tier":`Annuler les modifications de ce palier`,"admin.item.revert.load":`Annuler les modifications de cette charge`,"admin.item.revert.input_group":`Annuler les modifications de ce groupe d'entrée`,"admin.settings.topic.source.inverter":`Onduleur`,"admin.help.source.battery.advanced":`Capacité et sens de la puissance.`,"admin.help.source.battery.inverter_limit":`La puissance maximale que votre onduleur peut fournir à la fois. Load Shedder coupe des appareils avant que la maison ne la dépasse, tant qu'elle fonctionne sur la batterie.`,"admin.help.source.battery.inverter_output":`Sans lui, Load Shedder utilise la puissance de la maison.`,"admin.field.source.battery.inverter_max_output":`Sortie maximale`,"admin.inverter.no_limit":`Aucune limite d'onduleur : Load Shedder ne peut pas protéger votre onduleur d'une surcharge.`,"admin.inverter.mode_number":`Saisir un nombre`,"admin.inverter.mode_sensor":`Utiliser un capteur`,"admin.inverter.found":`Trouvé dans Home Assistant : {name} · {value}`,"admin.inverter.use_it":`L'utiliser`,"admin.inverter.use_it_named":`Utiliser {name}`,"admin.setup.recommended":`Recommandé : définir la sortie maximale de l'onduleur`,"admin.setup.recommended_about":`pour que Load Shedder puisse le protéger sur batterie`,"admin.setup.set_it":`Définir`,"admin.setup.set_it_about":`Définir la sortie maximale de l'onduleur`,"admin.power.recommended":`Définissez la sortie maximale de l'onduleur pour que Load Shedder puisse le protéger.`,"admin.now.title":`En ce moment`,"admin.now.keep":`Le garder`,"admin.now.on_for":`Allumé pendant {duration}`,"admin.now.off":`Éteint`,"admin.now.keep_help":`Prend effet tout de suite. Ne fait pas partie de vos modifications non enregistrées. Automatique laisse Load Shedder décider de nouveau.`,"admin.now.not_allowed":`Personne ne peut forcer cet appareil en marche ou à l'arrêt à la main. Activez cette option sous Avancé.`,"admin.now.save_to_apply":`Enregistrez pour appliquer votre modification à ceci.`,"admin.now.locked_help":`Load Shedder n'y touche plus tant que vous n'avez pas levé le verrouillage.`,"admin.now.until":`jusqu'à {time}`,"admin.now.keep_unavailable":`Forcer la marche ou l'arrêt n'est pas disponible pour le moment.`,"admin.field.tier.position":`Délestage`,"admin.settings.topic.tier.band":`Batterie`,"admin.settings.topic.tier.devices":`Appareils de ce palier`,"admin.help.tier.position":`Changez l'ordre sur la page Paliers.`,"admin.help.tier.allowed_sources":`Ses appareils peuvent rester allumés tant que l'une de ces sources alimente la maison. Choisissez-en au moins une.`,"admin.help.tier.preset":`{list}, ou vos propres valeurs.`,"admin.help.tier.advanced":`Uniquement quand un interrupteur est activé, surplus solaire minimal, et que faire quand les mesures sont trop anciennes.`,"admin.settings.more.battery":`Plus de réglages de la batterie`,"admin.tier.position.first":`En premier, avant {names}`,"admin.tier.position.last":`En dernier, après {names}`,"admin.tier.position.middle":`Après {before}, avant {after}`,"admin.tier.position.only":`Le seul palier`,"admin.settings.topic.load.now":`En ce moment`,"admin.help.load.entity_id":`Un appareil ne peut appartenir qu'à une seule charge.`,"admin.help.load.order":`Les numéros les plus bas sont délestés en premier. Laissez vide pour le mettre en dernier.`,"admin.help.load.action":`Les choix viennent de l'appareil : l'éteindre, ou changer un réglage qui consomme moins.`,"admin.help.load.power_entity":`Load Shedder lit ce qu'il consomme en ce moment.`,"admin.help.load.rated_w":`Puissance habituelle en marche. Sert de taille quand il n'y a pas de mesure.`,"admin.help.load.surge_factor":`Combien de fois sa puissance nominale il appelle au démarrage : 3 pour un compresseur, 1 pour un radiateur.`,"admin.help.load.min_times":`Protège les compresseurs.`,"admin.help.load.override_allowed":`Affiche les choix « Le garder » pour cet appareil.`,"admin.help.load.advanced":`Pointe au démarrage, durées minimales d'allumage et d'arrêt, entités liées, et si l'on peut le maintenir allumé ou éteint à la main.`,"admin.picker.add_entity":`+ Ajouter une entité`,"admin.field.load.action_value.set_temperature":`Température`,"admin.field.load.action_value.set_water_temperature":`Température de l'eau`,"admin.field.load.action_value.set_hvac_mode":`Mode CVC`,"admin.field.load.action_value.set_preset":`Préréglage`,"admin.field.load.action_value.set_operation_mode":`Mode de fonctionnement`,"admin.field.load.action_value.set_number":`Nombre`,"admin.field.load.action_value.set_option":`Option`,"admin.help.options.margin_w":`Gardée libre sous chaque limite.`,"admin.help.options.battery_floor_pct":`Les appareils sont coupés avant que la batterie ne passe sous ce seuil.`,"admin.help.options.nominal_v":`Sert à convertir les ampères en watts.`,"admin.help.options.house_load.mode":`Autres choix : calculée à partir de l'alimentation, ou somme des appareils gérés.`,"admin.help.options.override_durations_min":`Proposées quand quelqu'un garde un appareil allumé à la main.`,"admin.help.options.pause_durations_min":`Proposées quand quelqu'un met le délestage en pause sur le panneau du foyer.`,"admin.help.options.advanced":`Délais : l'écart entre deux rétablissements, le temps de stabilisation des mesures et le moment où un capteur est jugé lent.`,"admin.menu.import":`Importer les paramètres`,"admin.menu.import_dirty":`Enregistrez ou annulez d'abord vos modifications`,"admin.import.title":`Importer les paramètres`,"admin.import.choose.title":`Choisir un fichier`,"admin.import.choose.intro":`Remplace les sources, groupes d'entrée, paliers, charges et paramètres du site de {site} par ceux d'un fichier exporté depuis Load Shedder. Vous voyez ce qui change avant que quoi que ce soit ne soit remplacé.`,"admin.import.choose.button":`Choisir un fichier`,"admin.import.choose.hint":`Un fichier .json issu de « Exporter les paramètres »`,"admin.import.choose.export_line":`Pour garder une copie des paramètres actuels, exportez-les d'abord.`,"admin.import.preview.title":`Ce qui change`,"admin.import.another":`Choisir un autre fichier`,"admin.import.group.added":`Ajouté`,"admin.import.group.changed":`Modifié`,"admin.import.group.removed":`Supprimé`,"admin.import.group.options":`Paramètres du site`,"admin.import.kind.source":`source d'énergie`,"admin.import.kind.input_group":`groupe d'entrée`,"admin.import.kind.tier":`palier`,"admin.import.kind.load":`charge`,"admin.import.other_settings":`Autres paramètres`,"admin.import.other_items":`Un élément du fichier`,"admin.import.remove_warning":`Supprimer un élément supprime son appareil et l'historique de ses entités dans Home Assistant.`,"admin.import.note":`Les éléments que le fichier ne modifie pas ne sont pas listés. « Observation seule » n'est jamais reprise d'un fichier : le site garde son réglage actuel.`,"admin.import.cancel":`Annuler`,"admin.import.replace":`Remplacer la configuration de ce site`,"admin.import.error.heading":`Ce fichier ne peut pas être importé`,"admin.import.error.unknown_entities":`Ces entités n'existent pas dans Home Assistant : {entities}`,"admin.import.error.id_clash":`Certains de ses éléments appartiennent déjà à un autre site, {site} : {names}`,"admin.import.error.retyped":`Certains éléments du fichier ont ici un type différent : {names}`,"admin.import.error.problems.one":`Le fichier a {count} problème`,"admin.import.error.problems.other":`Le fichier a {count} problèmes`,"admin.import.error.fix_hint":`Corrigez-les dans le site d'où vient le fichier, puis exportez-le de nouveau.`,"admin.import.error.nothing_changed":`Rien n'a été modifié.`,"admin.import.error.not_a_file":`Ce n'est pas un fichier de paramètres de Load Shedder.`,"admin.import.error.newer_version":`Ce fichier vient d'une version plus récente de Load Shedder. Mettez d'abord Load Shedder à jour.`,"admin.import.error.failed":`Le fichier n'a pas pu être vérifié : {message}`,"admin.import.confirm.title":`Remplacer la configuration de {site} ?`,"admin.import.confirm.body":`{added}, {changed} et {removed}.`,"admin.import.confirm.added.one":`{count} élément est ajouté`,"admin.import.confirm.added.other":`{count} éléments sont ajoutés`,"admin.import.confirm.changed.one":`{count} modifié`,"admin.import.confirm.changed.other":`{count} modifiés`,"admin.import.confirm.removed.one":`{count} supprimé`,"admin.import.confirm.removed.other":`{count} supprimés`,"admin.import.confirm.removed_names.one":`L’appareil de {names} et son historique seront supprimés.`,"admin.import.confirm.removed_names.other":`{names} : leurs appareils et leur historique seront supprimés.`,"admin.import.confirm.undone":`Cette action est irréversible.`,"admin.import.confirm.replace":`Remplacer`,"admin.import.conflict":`Les paramètres de {site} ont changé depuis cet aperçu. Rien n’a été remplacé.`,"admin.import.preview_again":`Actualiser l’aperçu`,"admin.import.error.replace_failed":`La configuration n’a pas pu être remplacée : {message}`,"admin.import.done":`Paramètres importés`,"admin.import.error.lost":`Connexion perdue avant la réponse de Home Assistant. La configuration a peut-être été remplacée.`}},ci=new Set([`ar`]);function li(e,t){let n=e.toLowerCase().split(/[-_]/)[0]??``,r=n===`ar`||n===`fr`?n:`en`,i=t[r]??{},a=t.en??{},o=new Intl.PluralRules(r),s=r===`en`?o:new Intl.PluralRules(`en`),c=(e,t)=>{if(`${e}.other`in i||`${e}.other`in a)return i[`${e}.${o.select(t)}`]??i[`${e}.other`]??a[`${e}.${s.select(t)}`]??a[`${e}.other`]};return{t:(e,t)=>{let n=t?.count,r=(typeof n==`number`?c(e,n):void 0)??i[e]??a[e]??e;return t===void 0?r:r.replace(/\{(\w+)\}/g,(e,n)=>n in t?String(t[n]):e)},dir:ci.has(r)?`rtl`:`ltr`,lang:r}}function ui(e){return li(e,si)}var di=3e4;function ea(e){return e instanceof Error?e.message:typeof e==`string`?e:typeof e==`object`&&e&&`message`in e&&typeof e.message==`string`?e.message:``}var ta=class{constructor(e,t){this._host=e,this._getHass=t,this.error=void 0,this.now=new Date,e.addController(this)}hostConnected(){this._timer===void 0&&(this._timer=setInterval(()=>{this.now=new Date,this._host.requestUpdate()},di))}hostDisconnected(){this._timer!==void 0&&clearInterval(this._timer),this._timer=void 0}onSelect(e){this._call(`select`,`select_option`,{option:e.detail.option},{entity_id:e.detail.entityId})}onSwitch(e){let{entityId:t,on:n}=e.detail;this._call(`switch`,n?`turn_on`:`turn_off`,{},{entity_id:t})}onGenerator(e){let{deviceId:t,kind:n}=e.detail;this._call(`load_shedder`,`generator_${n}`,{},{device_id:t})}async _call(e,t,n,r){try{await this._getHass()?.callService(e,t,n,r,!1),this.error=void 0}catch(e){this.error=ea(e)}this._host.requestUpdate()}};function na(e,t,n){let r={type:`load_shedder/subscribe_status`};return t!==void 0&&(r.entry_id=t),e.connection.subscribeMessage(n,r,{resubscribe:!1})}function ra(e){return e.callWS({type:`load_shedder/version`})}var ia=1e3,aa=3e4;function oa(e){return typeof e==`object`&&!!e}var $=e=>typeof e==`string`;function sa(e){let t={...e};return typeof t.tier_level==`number`&&Number.isFinite(t.tier_level)||delete t.tier_level,$(t.tier)||delete t.tier,typeof t.override_allowed!=`boolean`&&(t.override_allowed=!0),t}function ca(e){if(!$(e.id)||!Array.isArray(e.load_ids))return;let t=e.level,n=e.eta;return{id:e.id,name:$(e.name)?e.name:``,level:typeof t==`number`&&Number.isFinite(t)?t:0,state:$(e.state)?e.state:`unknown`,enabled:e.enabled===!0,reason_text:$(e.reason_text)?e.reason_text:``,eta:$(n)?n:null,load_ids:e.load_ids.filter($),band_text:$(e.band_text)?e.band_text:``}}function la(e){let t=e=>Array.isArray(e)?e.filter(oa):[],n=t(e.tiers).map(ca).filter(e=>e!==void 0).sort((e,t)=>e.level-t.level),r=e.limit_pct,i=e.limit_mark_pct,a=e.paused_until;return{...e,loads:t(e.loads).map(sa),tiers:n,limit_pct:typeof r==`number`&&Number.isFinite(r)?r:null,limit_mark_pct:typeof i==`number`&&Number.isFinite(i)?i:null,limit_missing:e.limit_missing===`battery`?`battery`:null,pause_open_ended:e.pause_open_ended===!0,paused_until:$(a)?a:null}}H(`load-shedder-household-panel`,class extends R{static{this.properties={narrow:{type:Boolean},route:{attribute:!1},panel:{attribute:!1},_sites:{state:!0},_selected:{state:!0},_feed:{state:!0},_build:{state:!0},_lost:{state:!0}}}static{this.styles=[B,o`
      :host {
        display: block;
        min-block-size: 100%;
        container-type: inline-size;
        background: var(--primary-background-color, transparent);
      }
      .ls-header button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding: 0;
        color: inherit;
        background: transparent;
        border: 0;
      }
      .ls-header button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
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
        justify-content: center;
        min-block-size: 48px;
        min-inline-size: 48px;
        color: inherit;
        text-decoration: none;
        border-radius: var(--ls-radius);
      }
      .ls-admin-link:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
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
        max-inline-size: 1100px;
        margin-inline: auto;
        padding-block: 16px;
        padding-inline: 16px;
      }
      ls-banner,
      ls-alert {
        grid-column: 1 / -1;
      }
      ls-shedding-card {
        align-self: start;
      }
      @container (min-width: 870px) {
        .ls-body {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
          align-items: start;
        }
      }
    `]}constructor(){super(),this.reload=()=>location.reload(),this._translator=ui(`en`),this._watch=[],this._actions=new ta(this,()=>this._hass),this._generation=0,this._running=!1,this._attempt=0,this._firstEvent=!1,this._onDisconnected=()=>{this._running&&(this._lost=!0)},this._onReady=()=>{let e=this._hass;if(!this._running||e===void 0)return;this._generation+=1,this._retry!==void 0&&clearTimeout(this._retry),this._retry=void 0;let t=this._unsubscribe;this._unsubscribe=void 0;try{Promise.resolve(t?.()).catch(()=>void 0)}catch{}this._attempt=0,this._connect(e,this._generation,!0)},this.narrow=!1,this._sites=[],this._selected=void 0,this._feed=void 0,this._build=``,this._lost=!1}set hass(e){let t=this._hass;this._hass=e,this._start(),t!==void 0&&t.entities===e.entities&&t.devices===e.devices&&t.language===e.language&&this._watch.every(([t,n])=>e.states?.[t]===n)||(t?.language!==e.language&&(this._translator=ui(e.language)),this._watch=Object.values(e.entities??{}).filter(e=>e.platform===`load_shedder`).map(t=>[t.entity_id,e.states?.[t.entity_id]]),this._sites=ti(e))}connectedCallback(){super.connectedCallback(),this._start()}disconnectedCallback(){super.disconnectedCallback(),this._stop()}_start(){let e=this._hass;!this._running&&e!==void 0&&this.isConnected&&(this._running=!0,this._listening=e.connection,this._listening?.addEventListener?.(`disconnected`,this._onDisconnected),this._listening?.addEventListener?.(`ready`,this._onReady),this._connect(e,++this._generation,!1),this._readBuild(e,this._generation))}_stop(){this._running=!1,this._generation+=1,this._listening?.removeEventListener?.(`disconnected`,this._onDisconnected),this._listening?.removeEventListener?.(`ready`,this._onReady),this._listening=void 0,this._retry!==void 0&&clearTimeout(this._retry),this._retry=void 0,this._unsubscribe?.(),this._unsubscribe=void 0,this._attempt=0,this._feedVersion=void 0,this._firstEvent=!1}_connect(e,t,n){this._firstEvent=n,na(e,void 0,n=>{t===this._generation&&this._onFeed(n,e)}).then(e=>{t===this._generation?(this._unsubscribe=e,this._attempt=0,this._lost=!1):e()},()=>{if(t!==this._generation)return;this._lost=!0;let n=Math.min(ia*2**this._attempt,aa);this._attempt+=1,this._retry=setTimeout(()=>{this._retry=void 0,t===this._generation&&this._connect(this._hass??e,t,!0)},n)})}_readBuild(e,t){ra(e).then(e=>{t===this._generation&&typeof e?.build==`string`&&(this._build=e.build)},()=>void 0)}_onFeed(e,t){typeof e==`object`&&e&&Array.isArray(e.sites)&&(this._lost=!1,this._feed={...e,sites:e.sites.filter(oa).map(la)},(this._firstEvent||this._feedVersion!==void 0&&this._feedVersion!==e.version)&&this._readBuild(this._hass??t,this._generation),this._firstEvent=!1,this._feedVersion=e.version)}_site(){return this._sites.find(e=>e.deviceId===this._selected)??this._sites[0]}_feedSite(e){let t=this._feed?.sites??[];return e.entryId===void 0?t.find(t=>t.name===e.name)??(t.length===1&&this._sites.length===1?t[0]:void 0):t.find(t=>t.entry_id===e.entryId)}willUpdate(){this.setAttribute(`dir`,this._translator.dir)}_header(e){let{t}=this._translator,n=this._adminPath(e);return k`<div class="ls-header">
      ${this.narrow?k`<button
              type="button"
              aria-label=${t(`panel.menu`)}
              @click=${()=>V(this,`hass-toggle-menu`,void 0)}
            >
              ${z(`mdi:menu`)}
            </button>`:j}
      <div class="ls-header-title">
        ${this._sites.length>1&&e!==void 0?t(`panel.title_site`,{site:e.name}):`Load Shedder`}
      </div>
      ${this._sites.length>1?k`<select
              aria-label=${t(`panel.site`)}
              @change=${e=>this._selected=e.target.value}
            >
              ${this._sites.map(t=>k`<option value=${t.deviceId} ?selected=${t.deviceId===e?.deviceId}>${t.name}</option>`)}
            </select>`:j}
      ${n?k`<a class="ls-admin-link" href=${n} aria-label=${t(`panel.admin`)} title=${t(`panel.admin`)}>
              ${z(`mdi:cog`)}
            </a>`:j}
    </div>`}_adminPath(e){if(!this._isAdmin())return;let t=e?this._feedSite(e)?.entry_id:void 0;return t?`/load-shedder-admin?config_entry=${encodeURIComponent(t)}`:`/load-shedder-admin`}_isAdmin(){return this._hass?.user?.is_admin===!0}_banners(){let{t:e}=this._translator;return k`
      ${this._build!==``&&this._build!==`e79add275f6d`?k`<ls-banner
              kind="warning"
              .text=${e(`banner.reload_needed`)}
              .actionLabel=${e(`banner.reload`)}
              @ls-banner-action=${()=>this.reload()}
            ></ls-banner>`:j}
      ${this._lost?k`<ls-banner kind="warning" .text=${e(`banner.connection_lost`)}></ls-banner>`:j}
      ${this._feed===void 0&&!this._lost?k`<ls-banner kind="info" .text=${e(`panel.connecting`)}></ls-banner>`:j}
    `}_errorAlert(){let{t:e}=this._translator,t=this._actions.error;return t===void 0?j:k`<ls-alert
      tone="error"
      text=${t===``?e(`common.error_generic`):e(`common.error`,{message:t})}
    ></ls-alert>`}render(){if(this._hass===void 0)return j;let{t:e,lang:t}=this._translator,n=this._site();if(n===void 0)return k`${this._header(void 0)}
        <div class="ls-body">
          <ls-banner kind="info" .text=${e(`common.not_set_up`)}></ls-banner>${this._errorAlert()}
        </div>`;let r=this._feedSite(n);return k`
      ${this._header(n)}
      <div
        class="ls-body ls-container"
        @ls-select-option=${e=>this._actions.onSelect(e)}
        @ls-generator-request=${e=>this._actions.onGenerator(e)}
        @ls-switch-toggle=${e=>this._actions.onSwitch(e)}
        @ls-open-admin=${()=>{let e=this._adminPath(n);e!==void 0&&rn(e)}}
      >
        ${this._banners()}
        <ls-shedding-card
          .site=${n}
          .feed=${r}
          .t=${e}
          .lang=${t}
          .now=${this._actions.now}
          .error=${this._actions.error}
        ></ls-shedding-card>
        <ls-tiers-card
          .site=${n}
          .feed=${r}
          .t=${e}
          .lang=${t}
          .now=${this._actions.now}
          .isAdmin=${this._isAdmin()}
        ></ls-tiers-card>
      </div>
    `}});