var e=globalThis,t=e.ShadowRoot&&(e.ShadyCSS===void 0||e.ShadyCSS.nativeShadow)&&`adoptedStyleSheets`in Document.prototype&&`replace`in CSSStyleSheet.prototype,n=Symbol(),r=new WeakMap,i=class{constructor(e,t,r){if(this._$cssResult$=!0,r!==n)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,n=this.t;if(t&&e===void 0){let t=n!==void 0&&n.length===1;t&&(e=r.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),t&&r.set(n,e))}return e}toString(){return this.cssText}},a=e=>new i(typeof e==`string`?e:e+``,void 0,n),o=(e,...t)=>new i(e.length===1?e[0]:t.reduce((t,n,r)=>t+(e=>{if(!0===e._$cssResult$)return e.cssText;if(typeof e==`number`)return e;throw Error(`Value passed to 'css' function must be a 'css' function result: `+e+`. Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.`)})(n)+e[r+1],e[0]),e,n),s=(n,r)=>{if(t)n.adoptedStyleSheets=r.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let t of r){let r=document.createElement(`style`),i=e.litNonce;i!==void 0&&r.setAttribute(`nonce`,i),r.textContent=t.cssText,n.appendChild(r)}},c=t?e=>e:e=>e instanceof CSSStyleSheet?(e=>{let t=``;for(let n of e.cssRules)t+=n.cssText;return a(t)})(e):e,{is:l,defineProperty:u,getOwnPropertyDescriptor:d,getOwnPropertyNames:ee,getOwnPropertySymbols:te,getPrototypeOf:ne}=Object,f=globalThis,re=f.trustedTypes,ie=re?re.emptyScript:``,ae=f.reactiveElementPolyfillSupport,p=(e,t)=>e,m={toAttribute(e,t){switch(t){case Boolean:e=e?ie:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e)}return e},fromAttribute(e,t){let n=e;switch(t){case Boolean:n=e!==null;break;case Number:n=e===null?null:Number(e);break;case Object:case Array:try{n=JSON.parse(e)}catch{n=null}}return n}},oe=(e,t)=>!l(e,t),se={attribute:!0,type:String,converter:m,reflect:!1,useDefault:!1,hasChanged:oe};Symbol.metadata??=Symbol(`metadata`),f.litPropertyMetadata??=new WeakMap;var h=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=se){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&u(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:i}=d(this.prototype,e)??{get(){return this[t]},set(e){this[t]=e}};return{get:r,set(t){let a=r?.call(this);i?.call(this,t),this.requestUpdate(e,a,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??se}static _$Ei(){if(this.hasOwnProperty(p(`elementProperties`)))return;let e=ne(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(p(`finalized`)))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(p(`properties`))){let e=this.properties,t=[...ee(e),...te(e)];for(let n of t)this.createProperty(n,e[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[e,n]of t)this.elementProperties.set(e,n)}this._$Eh=new Map;for(let[e,t]of this.elementProperties){let n=this._$Eu(e,t);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let e of n)t.unshift(c(e))}else e!==void 0&&t.push(c(e));return t}static _$Eu(e,t){let n=t.attribute;return!1===n?void 0:typeof n==`string`?n:typeof e==`string`?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return s(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&!0===n.reflect){let i=(n.converter?.toAttribute===void 0?m:n.converter).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(r):this.setAttribute(r,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let e=n.getPropertyOptions(r),i=typeof e.converter==`function`?{fromAttribute:e.converter}:e.converter?.fromAttribute===void 0?m:e.converter;this._$Em=r;let a=i.fromAttribute(t,e.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(e,t,n,r=!1,i){if(e!==void 0){let a=this.constructor;if(!1===r&&(i=this[e]),n??=a.getPropertyOptions(e),!((n.hasChanged??oe)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,n))))return;this.C(e,t,n)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:i},a){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,a??t??this[e]),!0!==i||a!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),!0===r&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[e,t]of this._$Ep)this[e]=t;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[t,n]of e){let{wrapped:e}=n,r=this[t];!0!==e||this._$AL.has(t)||r===void 0||this.C(t,void 0,n,r)}}let e=!1,t=this._$AL;try{(e=this.shouldUpdate(t))?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(t){throw e=!1,this._$EM(),t}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(e){}firstUpdated(e){}};h.elementStyles=[],h.shadowRootOptions={mode:`open`},h[p(`elementProperties`)]=new Map,h[p(`finalized`)]=new Map,ae?.({ReactiveElement:h}),(f.reactiveElementVersions??=[]).push(`2.1.2`);var g=globalThis,ce=e=>e,_=g.trustedTypes,le=_?_.createPolicy(`lit-html`,{createHTML:e=>e}):void 0,ue=`$lit$`,v=`lit$${Math.random().toFixed(9).slice(2)}$`,de=`?`+v,et=`<${de}>`,y=document,b=()=>y.createComment(``),x=e=>e===null||typeof e!=`object`&&typeof e!=`function`,S=Array.isArray,tt=e=>S(e)||typeof e?.[Symbol.iterator]==`function`,C=`[ 	
\f\r]`,w=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,T=/-->/g,E=/>/g,D=RegExp(`>|${C}(?:([^\\s"'>=/]+)(${C}*=${C}*(?:[^ 	
\r"'\`<>=]|("|')|))|$)`,`g`),O=/'/g,nt=/"/g,rt=/^(?:script|style|textarea|title)$/i,k=(e=>(t,...n)=>({_$litType$:e,strings:t,values:n}))(1),A=Symbol.for(`lit-noChange`),j=Symbol.for(`lit-nothing`),it=new WeakMap,M=y.createTreeWalker(y,129);function at(e,t){if(!S(e)||!e.hasOwnProperty(`raw`))throw Error(`invalid template strings array`);return le===void 0?t:le.createHTML(t)}var ot=(e,t)=>{let n=e.length-1,r=[],i,a=t===2?`<svg>`:t===3?`<math>`:``,o=w;for(let t=0;t<n;t++){let n=e[t],s,c,l=-1,u=0;for(;u<n.length&&(o.lastIndex=u,(c=o.exec(n))!==null);)u=o.lastIndex,o===w?c[1]===`!--`?o=T:c[1]===void 0?c[2]===void 0?c[3]!==void 0&&(o=D):(rt.test(c[2])&&(i=RegExp(`</`+c[2],`g`)),o=D):o=E:o===D?c[0]===`>`?(o=i??w,l=-1):c[1]===void 0?l=-2:(l=o.lastIndex-c[2].length,s=c[1],o=c[3]===void 0?D:c[3]===`"`?nt:O):o===nt||o===O?o=D:o===T||o===E?o=w:(o=D,i=void 0);let d=o===D&&e[t+1].startsWith(`/>`)?` `:``;a+=o===w?n+et:l>=0?(r.push(s),n.slice(0,l)+ue+n.slice(l)+v+d):n+v+(l===-2?t:d)}return[at(e,a+(e[n]||`<?>`)+(t===2?`</svg>`:t===3?`</math>`:``)),r]},N=class e{constructor({strings:t,_$litType$:n},r){let i;this.parts=[];let a=0,o=0,s=t.length-1,c=this.parts,[l,u]=ot(t,n);if(this.el=e.createElement(l,r),M.currentNode=this.el.content,n===2||n===3){let e=this.el.content.firstChild;e.replaceWith(...e.childNodes)}for(;(i=M.nextNode())!==null&&c.length<s;){if(i.nodeType===1){if(i.hasAttributes())for(let e of i.getAttributeNames())if(e.endsWith(ue)){let t=u[o++],n=i.getAttribute(e).split(v),r=/([.?@])?(.*)/.exec(t);c.push({type:1,index:a,name:r[2],strings:n,ctor:r[1]===`.`?ct:r[1]===`?`?lt:r[1]===`@`?ut:I}),i.removeAttribute(e)}else e.startsWith(v)&&(c.push({type:6,index:a}),i.removeAttribute(e));if(rt.test(i.tagName)){let e=i.textContent.split(v),t=e.length-1;if(t>0){i.textContent=_?_.emptyScript:``;for(let n=0;n<t;n++)i.append(e[n],b()),M.nextNode(),c.push({type:2,index:++a});i.append(e[t],b())}}}else if(i.nodeType===8){if(i.data===de)c.push({type:2,index:a});else{let e=-1;for(;(e=i.data.indexOf(v,e+1))!==-1;)c.push({type:7,index:a}),e+=v.length-1}}a++}}static createElement(e,t){let n=y.createElement(`template`);return n.innerHTML=e,n}};function P(e,t,n=e,r){if(t===A)return t;let i=r===void 0?n._$Cl:n._$Co?.[r],a=x(t)?void 0:t._$litDirective$;return i?.constructor!==a&&(i?._$AO?.(!1),a===void 0?i=void 0:(i=new a(e))._$AT(e,n,r),r===void 0?n._$Cl=i:(n._$Co??=[])[r]=i),i!==void 0&&(t=P(e,i._$AS(e,t.values),i,r)),t}var st=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??y).importNode(t,!0);M.currentNode=r;let i=M.nextNode(),a=0,o=0,s=n[0];for(;s!==void 0;){if(a===s.index){let t;s.type===2?t=new F(i,i.nextSibling,this,e):s.type===1?t=new s.ctor(i,s.name,s.strings,this,e):s.type===6&&(t=new dt(i,this,e)),this._$AV.push(t),s=n[++o]}a!==s?.index&&(i=M.nextNode(),a++)}return M.currentNode=y,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings===void 0?n._$AI(e[t]):(n._$AI(e,n,t),t+=n.strings.length-2)),t++}},F=class e{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=j,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=P(this,e,t),x(e)?e===j||e==null||e===``?(this._$AH!==j&&this._$AR(),this._$AH=j):e!==this._$AH&&e!==A&&this._(e):e._$litType$===void 0?e.nodeType===void 0?tt(e)?this.k(e):this._(e):this.T(e):this.$(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==j&&x(this._$AH)?this._$AA.nextSibling.data=e:this.T(y.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n==`number`?this._$AC(e):(n.el===void 0&&(n.el=N.createElement(at(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let e=new st(r,this),n=e.u(this.options);e.p(t),this.T(n),this._$AH=e}}_$AC(e){let t=it.get(e.strings);return t===void 0&&it.set(e.strings,t=new N(e)),t}k(t){S(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,i=0;for(let a of t)i===n.length?n.push(r=new e(this.O(b()),this.O(b()),this,this.options)):r=n[i],r._$AI(a),i++;i<n.length&&(this._$AR(r&&r._$AB.nextSibling,i),n.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let t=ce(e).nextSibling;ce(e).remove(),e=t}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},I=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,i){this.type=1,this._$AH=j,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=i,n.length>2||n[0]!==``||n[1]!==``?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=j}_$AI(e,t=this,n,r){let i=this.strings,a=!1;if(i===void 0)e=P(this,e,t,0),(a=!x(e)||e!==this._$AH&&e!==A)&&(this._$AH=e);else{let r=e,o,s;for(e=i[0],o=0;o<i.length-1;o++)(s=P(this,r[n+o],t,o))===A&&(s=this._$AH[o]),a||=!x(s)||s!==this._$AH[o],s===j?e=j:e!==j&&(e+=(s??``)+i[o+1]),this._$AH[o]=s}a&&!r&&this.j(e)}j(e){e===j?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??``)}},ct=class extends I{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===j?void 0:e}},lt=class extends I{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==j)}},ut=class extends I{constructor(e,t,n,r,i){super(e,t,n,r,i),this.type=5}_$AI(e,t=this){if((e=P(this,e,t,0)??j)===A)return;let n=this._$AH,r=e===j&&n!==j||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==j&&(n===j||r);r&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH==`function`?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},dt=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){P(this,e)}};(0,g.litHtmlPolyfillSupport)?.(N,F),(g.litHtmlVersions??=[]).push(`3.3.3`);var en=(e,t,n)=>{let r=n?.renderBefore??t,i=r._$litPart$;if(i===void 0){let e=n?.renderBefore??null;r._$litPart$=i=new F(t.insertBefore(b(),e),e,void 0,n??{})}return i._$AI(e),i},L=globalThis,R=class extends h{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=en(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return A}};R._$litElement$=!0,R.finalized=!0,L.litElementHydrateSupport?.({LitElement:R}),(0,L.litElementPolyfillSupport)?.({LitElement:R}),(L.litElementVersions??=[]).push(`4.2.2`);var tn={"power-plug":`🔌`,"power-plug-off":`⊘`,battery:`🔋`,"transmission-tower":`⌁`,flash:`⚡️`,"solar-power":`☀️`,"generator-stationary":`⚙️`,"clock-outline":`🕒`,lock:`🔒`,"help-circle":`❓`,"alert-circle-outline":`⚠️`,"information-outline":`ℹ️`,pause:`⏸️`,play:`▶️`,"check-circle":`✔️`,"close-circle":`✖️`},nn=`•`;function z(e){return customElements.get(`ha-icon`)===void 0?k`<span class="ls-icon" aria-hidden="true">${tn[e.replace(/^mdi:/,``)]??nn}</span>`:k`<ha-icon class="ls-icon" icon=${e.trim()===``?`mdi:help-circle`:e} aria-hidden="true"></ha-icon>`}var rn=o`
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
`;function B(e,t,n){e.dispatchEvent(new CustomEvent(t,{detail:n,bubbles:!0,composed:!0}))}function V(e,t){customElements.get(e)||customElements.define(e,t)}V(`ls-banner`,class extends R{static{this.properties={kind:{type:String},text:{type:String},actionLabel:{type:String}}}static{this.styles=rn}constructor(){super(),this.kind=`info`,this.text=``,this.actionLabel=``}render(){return this.text===``?j:k`<div class="ls-banner" role="status">
      ${z(this.kind===`warning`?`mdi:alert-circle-outline`:`mdi:information-outline`)}<span class="ls-grow">${this.text}</span>${this.actionLabel===``?j:k`<button type="button" @click=${()=>B(this,`ls-banner-action`,void 0)}>
              ${this.actionLabel}
            </button>`}
    </div>`}});var an={en:{"common.not_set_up":`Load Shedder is not set up`,"common.site_missing":`The selected site was not found`,"common.several_sites":`Several sites found. Showing the first; choose one in the card settings.`,"common.showing_site":`Showing {name}.`,"common.unavailable":`Unavailable`,"common.error":`The action failed: {message}`,"common.error_generic":`The action failed`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Supply`,"supply.runtime":`about {hours} left`,"supply.runtime_none":`less than a minute left`,"supply.monitor_only":`Monitor only: nothing is switched`,"state.on":`On`,"state.shed":`Shed`,"state.restoring":`Restoring`,"state.override":`Override`,"state.locked_out":`Locked out`,"state.unmanaged":`Unmanaged`,"state.undetermined":`Undetermined`,"state.unavailable":`Unavailable`,"load.back":`Back {eta}`,"load.override_until":`Override until {time}`,"load.override":`Override`,"load.turn_on_now":`Turn on now`,"load.turn_on_now_named":`Turn on now · {duration}, {name}`,"load.keep_on_longer":`Or keep on longer`,"load.requested":`Requested…`,"load.may_shed_again":`May be switched off again if the supply is overloaded.`,"load.override_unavailable":`Override unavailable`,"override.automatic":`Automatic`,"override.keep_on":`Keep on {duration}`,"override.keep_off":`Keep off`,"pause.title":`Pause shedding`,"pause.for":`Pause {duration}`,"pause.resume":`Resume`,"pause.active":`Shedding is paused`,"generator.title":`Generator`,"generator.start":`Start generator`,"generator.stop":`Stop generator`,"generator.state.idle":`Idle`,"generator.state.start_requested":`Start requested`,"generator.state.starting":`Starting`,"generator.state.running":`Running`,"generator.state.cooldown":`Cooling down`,"generator.state.failed":`Failed`,"generator.state.unavailable":`Unavailable`,"tier.heading":`Tier: {name}`,"tier.none":`No tier`,"loads.title":`Loads`,"loads.empty":`No loads to show`,"recent.title":`Recent actions`,"recent.empty":`No recent actions`,"recent.unavailable":`Recent actions are not available yet`,"banner.connection_lost":`Connection lost`,"banner.reload_needed":`The integration was updated. Reload this page.`,"banner.reload":`Reload`,"panel.site":`Site`,"panel.admin":`Admin`,"panel.menu":`Menu`,"panel.connecting":`Connecting to live updates…`,"card.site":`Site`,"card.title":`Title`,"card.show_generators":`Show generators`,"card.show_pause":`Show pause control`,"admin.tab.overview":`Overview`,"admin.tab.trace":`Trace`,"admin.site":`Site`,"admin.sites_empty":`No sites are set up`,"admin.not_admin":`This panel is for administrators only`,"admin.title":`Load Shedder administration`,"admin.check.supply":`Supply`,"admin.check.tier":`Tier`,"admin.check.guard":`Overload guard`,"admin.check.restore":`Restore`,"admin.check.lockout":`Lockout`,"admin.check.override":`Override`,"admin.check.release":`Release`,"admin.check.monitor_only":`Monitor only`,"admin.result.ok":`OK`,"admin.result.blocks":`Blocks`,"admin.result.info":`Note`,"admin.why.title":`Why now`,"admin.why.eta":`Expected {time}`,"admin.source.title":`Sources`,"admin.source.available":`Available`,"admin.source.connected":`Connected`,"admin.source.starting":`Starting`,"admin.source.flow":`Flow`,"admin.source.headroom":`Headroom`,"admin.source.update_interval":`Update interval`,"admin.source.yes":`Yes`,"admin.source.no":`No`,"admin.source.unknown":`Unknown`,"admin.action.release_all":`Release all`,"admin.action.cancel_release":`Cancel release`,"admin.action.monitor_only_on":`Monitor only on`,"admin.action.monitor_only_off":`Monitor only off`,"admin.action.clear_lockout":`Clear lockout`,"admin.action.clear_failed_start":`Clear failed start`,"admin.action.export":`Export`,"admin.action.confirm":`Confirm`,"admin.action.cancel":`Cancel`,"admin.confirm.release_all":`Release all shed loads? They are restored one after another, and the supply may become overloaded.`,"admin.confirm.monitor_only_on":`Turn monitor only on? Nothing is switched until you turn it off.`,"admin.confirm.monitor_only_off":`Turn monitor only off? Loads are switched again.`,"admin.banner.removed":`This site was removed. Choose another site.`,"admin.banner.site_not_loaded":`The requested site is not loaded. Showing the first site instead.`,"admin.banner.render_error":`This view could not be drawn. Use the load_shedder.* actions in Developer tools instead.`,"admin.empty.loads":`No loads`,"admin.empty.sources":`No sources`,"admin.empty.tiers":`No tiers`,"admin.empty.checks":`No checks`,"admin.empty.trace":`No decisions recorded yet`,"admin.trace.title":`Decision trace`,"admin.trace.filter":`Filter`,"admin.trace.filter.all":`All`,"admin.trace.filter.applied":`Applied`,"admin.trace.filter.would":`Would apply`,"admin.trace.filter.refused":`Refused`,"admin.trace.filter.failed":`Failed`,"admin.export.title":`Export configuration`,"admin.export.failed":`The export failed: {message}`,"admin.supply.candidates":`Candidates: {names}`,"admin.supply.evidence":`Evidence: {text}`,"admin.source.interval_value":`{n} s`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.cap":`Active limit: {value} W`,"admin.source.over_target":`Over target`,"admin.source.over_cap":`Over active limit`,"admin.battery.line":`Battery {soc} %`,"admin.battery.runtime":`Battery runtime {hours} h`,"admin.tier.allowed":`Allowed`,"admin.tier.shed":`Shed`,"admin.tier.level":`Level {level}`,"admin.load.tier_missing":`Tier missing`,"admin.load.why_toggle":`Why now: {name}`,"admin.trace.filter_target":`Target`,"admin.trace.filter_outcome":`Outcome`,"admin.trace.target_removed":`Removed target`,"admin.trace.show_forget":`Show internal entries`,"admin.trace.action.shed":`Shed`,"admin.trace.action.restore":`Restore`,"admin.trace.action.gen_start":`Start generator`,"admin.trace.action.gen_stop":`Stop generator`,"admin.trace.action.forget":`Forget`,"admin.source.binding_w":`Limited by power`,"admin.source.binding_a":`Limited by current`,"admin.status.overload":`Overload`,"admin.status.no_overload":`No overload`,"admin.status.shed_level":`Shed level {level}`,"admin.status.paused_until":`Paused until {time}`,"admin.status.release_active":`Release in progress`,"admin.banner.monitor_only":`Monitor only is on. Nothing is switched.`,"admin.release.none_shed":`No load is shed`,"admin.toolbar.monitor_only":`Monitor only`,"admin.toolbar.on":`On`,"admin.toolbar.off":`Off`,"admin.confirm.title":`Please confirm`,"admin.sites_loading":`Loading sites…`,"admin.field.default":`(default)`,"admin.field.not_a_number":`Enter a number.`,"admin.field.remove_value":`Remove {value}`,"admin.field.add_value":`Add`,"admin.field.none":`Not set`,"admin.field.on":`On`,"admin.field.off":`Off`,"admin.picker.search":`Search by name or entity ID`,"admin.picker.no_match":`No matching entity.`,"admin.picker.narrow":`Type to narrow the list`,"admin.picker.used_by":`Used by {name}`,"admin.picker.missing":`Missing`,"admin.picker.remove":`Remove {name}`,"admin.live.unavailable":`Unavailable`,"admin.error.action_required":`Choose what to do when this load is shed.`,"admin.error.allowed_sources_required":`Choose at least one source.`,"admin.error.band_hysteresis":`Restore above must be higher than shed below.`,"admin.error.band_incomplete":`Enter both values or neither.`,"admin.error.battery_exists":`The site already has a battery.`,"admin.error.battery_level_required":`Choose either a state-of-charge sensor or a voltage sensor.`,"admin.error.cap_required":`Enter a maximum current or a maximum power.`,"admin.error.entity_in_use":`Another load already manages this entity.`,"admin.error.evidence_required":`Choose at least one sensor that shows whether power is there: a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.hold_needs_switch":`Hold mode needs a switch or toggle helper output. Choose one, or switch to pulse.`,"admin.error.house_load_entity_required":`Choose the house load sensor.`,"admin.error.invalid_duration":`Enter whole minutes greater than 0.`,"admin.error.invalid_format":`This value is not valid.`,"admin.error.invalid_position_map":`Map each state to one of the members.`,"admin.error.invalid_state_map":`Use only connected, running, starting or off as values, in a list of state: value pairs.`,"admin.error.level_in_use":`Another tier already has this level.`,"admin.error.member_in_other_group":`A source can be in only one group.`,"admin.error.members_required":`Choose at least two sources.`,"admin.error.min_v_above_nominal":`The lowest voltage must not be above the nominal voltage.`,"admin.error.name_required":`Enter a name.`,"admin.error.out_of_range":`Outside the allowed range.`,"admin.error.preferred_required":`Choose the preferred source from the members.`,"admin.error.preset_needs_percent":`Presets are in percent. Enter the voltages yourself for a battery measured in volts.`,"admin.error.rated_required":`Enter the rated power, above 0 W.`,"admin.error.role_taken":`This sensor does the same job as another chosen sensor. Choose one sensor for each job.`,"admin.error.sensor_unusable":`This sensor cannot be used here. Choose a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.threshold_required":`A voltage sensor needs a threshold.`,"admin.error.tier_missing":`This tier no longer exists.`,"admin.error.tolerant_incomplete":`A tolerant cap needs both the allowed overload and how long it is allowed.`,"admin.error.value_required":`Choose a value.`,"admin.error.unknown":`Problem: {code}`,"admin.settings.advanced":`Advanced`,"admin.settings.topic.options.general":`General`,"admin.settings.topic.options.house_load":`House load`,"admin.settings.topic.options.advanced":`Timing`,"admin.settings.topic.tier.tier":`Tier`,"admin.settings.topic.tier.advanced":`Battery band and rules`,"admin.settings.topic.load.target":`Target`,"admin.settings.topic.load.action":`Shed action`,"admin.settings.topic.load.power":`Power`,"admin.settings.topic.load.advanced":`Tuning`,"admin.field.options.margin_w":`Safety margin`,"admin.field.options.nominal_v":`Nominal voltage`,"admin.field.options.battery_floor_pct":`Battery floor`,"admin.field.options.notify_targets":`Notify`,"admin.field.options.override_durations_min":`Override durations`,"admin.field.options.pause_durations_min":`Pause durations`,"admin.field.options.house_load.mode":`Source`,"admin.field.options.house_load.entity_id":`House load sensor`,"admin.field.options.restore_gap_s":`Restore gap`,"admin.field.options.settle_s":`Settle time`,"admin.field.options.slow_sensor_warn_s":`Slow sensor warning`,"admin.field.options.notify_rate_limit_s":`Notification rate limit`,"admin.field.tier.name":`Name`,"admin.field.tier.level":`Level`,"admin.field.tier.allowed_sources":`Allowed sources`,"admin.field.tier.preset":`Preset`,"admin.field.tier.shed_below":`Shed below`,"admin.field.tier.restore_above":`Restore above`,"admin.field.tier.band_applies_on":`Apply the band on`,"admin.field.tier.permission_entity":`Permission`,"admin.field.tier.surplus_min_w":`Minimum surplus`,"admin.field.tier.stale_policy":`When readings go stale`,"admin.field.load.name":`Name`,"admin.field.load.entity_id":`Target entity`,"admin.field.load.tier_id":`Tier`,"admin.field.load.order":`Order`,"admin.field.load.action":`Action`,"admin.field.load.power_entity":`Power sensor`,"admin.field.load.current_entity":`Current sensor`,"admin.field.load.rated_w":`Rated power`,"admin.field.load.surge_factor":`Surge factor`,"admin.field.load.min_on_s":`Minimum on time`,"admin.field.load.min_off_s":`Minimum off time`,"admin.field.load.related_entities":`Related entities`,"admin.field.load.override_allowed":`Allow manual override`,"admin.field.choice.house_load_mode.none":`Not used`,"admin.field.choice.house_load_mode.measured":`Measured by a sensor`,"admin.field.choice.house_load_mode.derived":`Derived from the supply`,"admin.field.choice.house_load_mode.sum_of_loads":`Sum of the managed loads`,"admin.field.choice.stale_policy.hold":`Hold the loads as they are`,"admin.field.choice.stale_policy.shed":`Shed the loads`,"admin.field.choice.tier_preset.none":`No preset`,"admin.field.choice.tier_preset.conservative":`Conservative (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Balanced (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Aggressive (45 / 60)`,"admin.field.choice.tier_preset.custom":`Custom`,"admin.field.choice.shed_action.turn_off":`Turn off`,"admin.field.choice.shed_action.set_hvac_mode":`Set the HVAC mode`,"admin.field.choice.shed_action.set_preset":`Set the preset`,"admin.field.choice.shed_action.set_temperature":`Set the temperature`,"admin.field.choice.shed_action.set_operation_mode":`Set the operation mode`,"admin.field.choice.shed_action.set_water_temperature":`Set the water temperature`,"admin.field.choice.shed_action.set_number":`Set the number`,"admin.field.choice.shed_action.set_option":`Select an option`,"admin.settings.allow_battery_hint":`A band only counts while this tier may run on the battery, and the battery is not allowed yet.`,"admin.settings.allow_battery":`Allow battery`,"admin.settings.action_value":`Value`,"admin.tab.settings":`Settings`,"admin.settings.section.options":`Site options`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Input groups`,"admin.settings.section.tiers":`Tiers`,"admin.settings.section.loads":`Loads`,"admin.settings.add_tier":`+ Add tier`,"admin.settings.add_load":`+ Add load`,"admin.settings.changed":`changed`,"admin.settings.problem":`{count} problem`,"admin.settings.problems":`{count} problems`,"admin.settings.will_be_removed":`will be removed`,"admin.settings.undo":`Undo`,"admin.settings.remove":`Remove`,"admin.settings.revert":`Revert this item`,"admin.settings.open_in_ha":`Open in Home Assistant`,"admin.settings.move_up":`Move {name} up`,"admin.settings.move_down":`Move {name} down`,"admin.settings.drag":`Drag to reorder`,"admin.settings.moved":`{name} moved to position {position}`,"admin.settings.remove_tier_title":`Remove tier {name}? It still has loads.`,"admin.settings.move_loads_to":`Move its loads to`,"admin.settings.remove_loads_too":`Remove them too`,"admin.settings.action_reset":`The target changed, so the shed action was reset.`,"admin.settings.read_only_note":`Sources and input groups are edited in Home Assistant for now`,"admin.settings.row_menu":`More actions`,"admin.settings.new_tier":`New tier`,"admin.settings.new_load":`New load`,"admin.settings.sensors":`Sensors: {count}`,"admin.settings.members":`Members: {count}`,"admin.settings.suggest_failed":`Could not look up this target. Pick it again once the entity exists.`},ar:{"common.not_set_up":`Load Shedder غير مُعدّ`,"common.site_missing":`لم يُعثر على الموقع المحدد`,"common.several_sites":`يوجد أكثر من موقع. يُعرض الأول؛ اختر موقعًا من إعدادات البطاقة.`,"common.showing_site":`المعروض: {name}.`,"common.unavailable":`غير متاح`,"common.error":`فشل الإجراء: {message}`,"common.error_generic":`فشل الإجراء`,"duration.min":`{n} د`,"duration.hour":`{n} س`,"duration.hour_min":`{h} س {m} د`,"supply.title":`التغذية`,"supply.runtime":`يتبقى نحو {hours}`,"supply.runtime_none":`يتبقى أقل من دقيقة`,"supply.monitor_only":`المراقبة فقط: لا يتم فصل أي حمل`,"state.on":`يعمل`,"state.shed":`مفصول`,"state.restoring":`تتم إعادة الوصل`,"state.override":`تجاوز`,"state.locked_out":`مقفل`,"state.unmanaged":`غير مُدار`,"state.undetermined":`غير محدد`,"state.unavailable":`غير متاح`,"load.back":`يعود {eta}`,"load.override_until":`التجاوز حتى {time}`,"load.override":`تجاوز`,"load.turn_on_now":`تشغيل الآن`,"load.turn_on_now_named":`تشغيل الآن · {duration}، {name}`,"load.keep_on_longer":`أو إبقاؤه مشغّلًا لمدة أطول`,"load.requested":`تم الطلب…`,"load.may_shed_again":`قد يُفصل مجددًا عند زيادة الحمل على مصدر التغذية.`,"load.override_unavailable":`التجاوز غير متاح`,"override.automatic":`تلقائي`,"override.keep_on":`إبقاؤه مشغّلًا {duration}`,"override.keep_off":`إبقاؤه متوقفًا`,"pause.title":`إيقاف الفصل مؤقتًا`,"pause.for":`إيقاف مؤقت {duration}`,"pause.resume":`استئناف الفصل`,"pause.active":`الفصل متوقف مؤقتًا`,"generator.title":`المولّد`,"generator.start":`تشغيل المولّد`,"generator.stop":`إيقاف المولّد`,"generator.state.idle":`خامل`,"generator.state.start_requested":`طُلب التشغيل`,"generator.state.starting":`جارٍ بدء التشغيل`,"generator.state.running":`قيد التشغيل`,"generator.state.cooldown":`قيد التبريد`,"generator.state.failed":`فشل`,"generator.state.unavailable":`غير متاح`,"tier.heading":`مستوى الأولوية: {name}`,"tier.none":`بلا مستوى`,"loads.title":`الأحمال`,"loads.empty":`لا توجد أحمال للعرض`,"recent.title":`الإجراءات الأخيرة`,"recent.empty":`لا توجد إجراءات حديثة`,"recent.unavailable":`الإجراءات الأخيرة غير متاحة بعد`,"banner.connection_lost":`انقطع الاتصال`,"banner.reload_needed":`تم تحديث التكامل. أعد تحميل هذه الصفحة.`,"banner.reload":`إعادة التحميل`,"panel.site":`الموقع`,"panel.admin":`لوحة الإدارة`,"panel.menu":`القائمة`,"panel.connecting":`جارٍ الاتصال بالتحديثات الحية…`,"card.site":`الموقع`,"card.title":`العنوان`,"card.show_generators":`إظهار المولّدات`,"card.show_pause":`إظهار التحكم بالإيقاف المؤقت`,"admin.tab.overview":`نظرة عامة`,"admin.tab.trace":`سجل القرارات`,"admin.site":`الموقع`,"admin.sites_empty":`لا توجد مواقع مُعدّة`,"admin.not_admin":`هذه اللوحة للمشرفين فقط`,"admin.title":`إدارة Load Shedder`,"admin.check.supply":`التغذية`,"admin.check.tier":`مستوى الأولوية`,"admin.check.guard":`حماية الحمل الزائد`,"admin.check.restore":`إعادة الوصل`,"admin.check.lockout":`القفل`,"admin.check.override":`التجاوز`,"admin.check.release":`رفع الفصل`,"admin.check.monitor_only":`المراقبة فقط`,"admin.result.ok":`سليم`,"admin.result.blocks":`يمنع`,"admin.result.info":`ملاحظة`,"admin.why.title":`لماذا الآن`,"admin.why.eta":`متوقع {time}`,"admin.source.title":`المصادر`,"admin.source.available":`متاح`,"admin.source.connected":`متصل`,"admin.source.starting":`جارٍ بدء التشغيل`,"admin.source.flow":`التدفق`,"admin.source.headroom":`القدرة المتاحة`,"admin.source.update_interval":`الفاصل بين التحديثات`,"admin.source.yes":`نعم`,"admin.source.no":`لا`,"admin.source.unknown":`غير معروف`,"admin.action.release_all":`رفع الفصل عن الكل`,"admin.action.cancel_release":`إلغاء رفع الفصل`,"admin.action.monitor_only_on":`تشغيل وضع المراقبة فقط`,"admin.action.monitor_only_off":`إيقاف وضع المراقبة فقط`,"admin.action.clear_lockout":`مسح القفل`,"admin.action.clear_failed_start":`مسح فشل التشغيل`,"admin.action.export":`تصدير`,"admin.action.confirm":`تأكيد`,"admin.action.cancel":`إلغاء`,"admin.confirm.release_all":`رفع الفصل عن كل الأحمال المفصولة؟ تتم إعادة وصلها تباعًا، وقد يحدث حمل زائد على التغذية.`,"admin.confirm.monitor_only_on":`تشغيل وضع المراقبة فقط؟ لن يُفصل أي حمل أو يُوصل حتى تُوقفه.`,"admin.confirm.monitor_only_off":`إيقاف وضع المراقبة فقط؟ ستُفصل الأحمال وتُوصل من جديد.`,"admin.banner.removed":`أُزيل هذا الموقع. اختر موقعًا آخر.`,"admin.banner.site_not_loaded":`الموقع المطلوب غير محمّل. يُعرض الموقع الأول بدلًا منه.`,"admin.banner.render_error":`تعذّر عرض هذه الواجهة. استخدم إجراءات load_shedder.* في أدوات المطور بدلًا منها.`,"admin.empty.loads":`لا توجد أحمال`,"admin.empty.sources":`لا توجد مصادر`,"admin.empty.tiers":`لا توجد مستويات أولوية`,"admin.empty.checks":`لا توجد فحوصات`,"admin.empty.trace":`لم تُسجَّل قرارات بعد`,"admin.trace.title":`سجل القرارات`,"admin.trace.filter":`تصفية`,"admin.trace.filter.all":`الكل`,"admin.trace.filter.applied":`منفَّذ`,"admin.trace.filter.would":`كان سيُنفَّذ`,"admin.trace.filter.refused":`مرفوض`,"admin.trace.filter.failed":`فشل`,"admin.export.title":`تصدير الإعدادات`,"admin.export.failed":`فشل التصدير: {message}`,"admin.supply.candidates":`المصادر المرشحة: {names}`,"admin.supply.evidence":`الدلائل: {text}`,"admin.source.interval_value":`{n} ث`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.cap":`الحد الفعّال: {value} W`,"admin.source.over_target":`فوق الهدف`,"admin.source.over_cap":`فوق الحد الفعّال`,"admin.battery.line":`البطارية {soc} %`,"admin.battery.runtime":`مدة عمل البطارية {hours} س`,"admin.tier.allowed":`مسموح`,"admin.tier.shed":`مفصول`,"admin.tier.level":`الرتبة {level}`,"admin.load.tier_missing":`مستوى الأولوية مفقود`,"admin.load.why_toggle":`لماذا الآن: {name}`,"admin.trace.filter_target":`الهدف`,"admin.trace.filter_outcome":`النتيجة`,"admin.trace.target_removed":`هدف محذوف`,"admin.trace.show_forget":`عرض الإدخالات الداخلية`,"admin.trace.action.shed":`فصل`,"admin.trace.action.restore":`إعادة الوصل`,"admin.trace.action.gen_start":`تشغيل المولّد`,"admin.trace.action.gen_stop":`إيقاف المولّد`,"admin.trace.action.forget":`نسيان`,"admin.source.binding_w":`مقيَّد بالقدرة`,"admin.source.binding_a":`مقيَّد بالتيار`,"admin.status.overload":`حمل زائد`,"admin.status.no_overload":`لا يوجد حمل زائد`,"admin.status.shed_level":`مستوى الفصل {level}`,"admin.status.paused_until":`متوقف مؤقتًا حتى {time}`,"admin.status.release_active":`رفع الفصل جارٍ`,"admin.banner.monitor_only":`وضع المراقبة فقط مفعّل. لن يُفصل أي حمل أو يُوصل.`,"admin.release.none_shed":`لا يوجد حمل مفصول`,"admin.toolbar.monitor_only":`المراقبة فقط`,"admin.toolbar.on":`مفعّل`,"admin.toolbar.off":`معطّل`,"admin.confirm.title":`تأكيد`,"admin.sites_loading":`جارٍ تحميل المواقع…`,"admin.field.default":`(افتراضي)`,"admin.field.not_a_number":`أدخل رقمًا.`,"admin.field.remove_value":`إزالة {value}`,"admin.field.add_value":`إضافة`,"admin.field.none":`غير محدد`,"admin.field.on":`مفعّل`,"admin.field.off":`معطّل`,"admin.picker.search":`ابحث بالاسم أو معرّف الكيان`,"admin.picker.no_match":`لا يوجد كيان مطابق.`,"admin.picker.narrow":`اكتب لتضييق القائمة`,"admin.picker.used_by":`مستخدم في {name}`,"admin.picker.missing":`مفقود`,"admin.picker.remove":`إزالة {name}`,"admin.live.unavailable":`غير متاح`,"admin.error.action_required":`اختر ما يُفعل عند فصل هذا الحمل.`,"admin.error.allowed_sources_required":`اختر مصدرًا واحدًا على الأقل.`,"admin.error.band_hysteresis":`يجب أن تكون قيمة "إعادة الوصل فوق" أعلى من قيمة "الفصل تحت".`,"admin.error.band_incomplete":`أدخل القيمتين معًا أو اتركهما فارغتين.`,"admin.error.battery_exists":`للموقع بطارية بالفعل.`,"admin.error.battery_level_required":`اختر مستشعر حالة الشحن أو مستشعر الجهد.`,"admin.error.cap_required":`أدخل أقصى تيار أو أقصى قدرة.`,"admin.error.entity_in_use":`حمل آخر يدير هذا الكيان بالفعل.`,"admin.error.evidence_required":`اختر مستشعرًا واحدًا على الأقل يدل على وجود الكهرباء: مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.hold_needs_switch":`الوضع المستمر يحتاج إلى مخرج من نوع مفتاح أو مدخل بوليني. اختر واحدًا منهما أو انتقل إلى وضع النبضة.`,"admin.error.house_load_entity_required":`اختر مستشعر حمل المنزل.`,"admin.error.invalid_duration":`أدخل عدد دقائق صحيحًا أكبر من 0.`,"admin.error.invalid_format":`هذه القيمة غير صالحة.`,"admin.error.invalid_position_map":`اربط كل حالة بأحد الأعضاء.`,"admin.error.invalid_state_map":`استخدم القيم connected أو running أو starting أو off فقط، في قائمة أزواج بالشكل حالة: قيمة.`,"admin.error.level_in_use":`لمستوى أولوية آخر هذه الرتبة بالفعل.`,"admin.error.member_in_other_group":`يمكن أن يكون المصدر في مجموعة واحدة فقط.`,"admin.error.members_required":`اختر مصدرين على الأقل.`,"admin.error.min_v_above_nominal":`يجب ألا يزيد أدنى جهد على الجهد الاسمي.`,"admin.error.name_required":`أدخل اسمًا.`,"admin.error.out_of_range":`خارج النطاق المسموح.`,"admin.error.preferred_required":`اختر المصدر المفضّل من بين الأعضاء.`,"admin.error.preset_needs_percent":`قيم الضبط المسبق بالنسبة المئوية. أدخل قيم الجهد بنفسك إذا كانت البطارية تُقاس بالفولت.`,"admin.error.rated_required":`أدخل القدرة المقنّنة، أعلى من 0 W.`,"admin.error.role_taken":`هذا المستشعر يؤدي الوظيفة نفسها التي يؤديها مستشعر آخر مختار. اختر مستشعرًا واحدًا لكل وظيفة.`,"admin.error.sensor_unusable":`لا يمكن استخدام هذا المستشعر هنا. اختر مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.threshold_required":`مستشعر الجهد يحتاج إلى عتبة.`,"admin.error.tier_missing":`مستوى الأولوية هذا لم يعد موجودًا.`,"admin.error.tolerant_incomplete":`الحد المتسامح يحتاج إلى الحمل الزائد المسموح ومدة السماح به معًا.`,"admin.error.value_required":`اختر قيمة.`,"admin.error.unknown":`مشكلة: {code}`,"admin.settings.advanced":`متقدم`,"admin.settings.topic.options.general":`عام`,"admin.settings.topic.options.house_load":`حمل المنزل`,"admin.settings.topic.options.advanced":`التوقيت`,"admin.settings.topic.tier.tier":`مستوى الأولوية`,"admin.settings.topic.tier.advanced":`نطاق البطارية والقواعد`,"admin.settings.topic.load.target":`الهدف`,"admin.settings.topic.load.action":`إجراء الفصل`,"admin.settings.topic.load.power":`القدرة`,"admin.settings.topic.load.advanced":`الضبط`,"admin.field.options.margin_w":`هامش الأمان`,"admin.field.options.nominal_v":`الجهد الاسمي`,"admin.field.options.battery_floor_pct":`الحد الأدنى للبطارية`,"admin.field.options.notify_targets":`خدمات الإشعار`,"admin.field.options.override_durations_min":`مدد التجاوز`,"admin.field.options.pause_durations_min":`مدد الإيقاف المؤقت`,"admin.field.options.house_load.mode":`المصدر`,"admin.field.options.house_load.entity_id":`مستشعر حمل المنزل`,"admin.field.options.restore_gap_s":`الفاصل بين عمليات إعادة الوصل`,"admin.field.options.settle_s":`مدة الاستقرار`,"admin.field.options.slow_sensor_warn_s":`تحذير المستشعر البطيء`,"admin.field.options.notify_rate_limit_s":`حد معدل الإشعارات`,"admin.field.tier.name":`الاسم`,"admin.field.tier.level":`الرتبة`,"admin.field.tier.allowed_sources":`المصادر المسموحة`,"admin.field.tier.preset":`الضبط المسبق`,"admin.field.tier.shed_below":`الفصل تحت`,"admin.field.tier.restore_above":`إعادة الوصل فوق`,"admin.field.tier.band_applies_on":`تطبيق النطاق على`,"admin.field.tier.permission_entity":`الإذن`,"admin.field.tier.surplus_min_w":`أدنى فائض`,"admin.field.tier.stale_policy":`عندما تصبح القراءات قديمة`,"admin.field.load.name":`الاسم`,"admin.field.load.entity_id":`الكيان المستهدف`,"admin.field.load.tier_id":`المستوى`,"admin.field.load.order":`الترتيب`,"admin.field.load.action":`الإجراء`,"admin.field.load.power_entity":`مستشعر القدرة`,"admin.field.load.current_entity":`مستشعر التيار`,"admin.field.load.rated_w":`القدرة المقنّنة`,"admin.field.load.surge_factor":`معامل الإقلاع`,"admin.field.load.min_on_s":`أقل مدة وصل`,"admin.field.load.min_off_s":`أقل مدة إيقاف`,"admin.field.load.related_entities":`الكيانات المرتبطة`,"admin.field.load.override_allowed":`السماح بالتجاوز اليدوي`,"admin.field.choice.house_load_mode.none":`غير مستخدم`,"admin.field.choice.house_load_mode.measured":`مقيس بمستشعر`,"admin.field.choice.house_load_mode.derived":`مشتق من التغذية`,"admin.field.choice.house_load_mode.sum_of_loads":`مجموع الأحمال المُدارة`,"admin.field.choice.stale_policy.hold":`إبقاء الأحمال كما هي`,"admin.field.choice.stale_policy.shed":`فصل الأحمال`,"admin.field.choice.tier_preset.none":`بدون ضبط مسبق`,"admin.field.choice.tier_preset.conservative":`متحفظ (25 / 40)`,"admin.field.choice.tier_preset.balanced":`متوازن (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`جريء (45 / 60)`,"admin.field.choice.tier_preset.custom":`مخصّص`,"admin.field.choice.shed_action.turn_off":`إيقاف`,"admin.field.choice.shed_action.set_hvac_mode":`ضبط وضع التكييف`,"admin.field.choice.shed_action.set_preset":`تطبيق الضبط المسبق`,"admin.field.choice.shed_action.set_temperature":`ضبط درجة الحرارة`,"admin.field.choice.shed_action.set_operation_mode":`ضبط وضع التشغيل`,"admin.field.choice.shed_action.set_water_temperature":`ضبط درجة حرارة الماء`,"admin.field.choice.shed_action.set_number":`ضبط الرقم`,"admin.field.choice.shed_action.set_option":`اختيار خيار`,"admin.settings.allow_battery_hint":`لا يُحتسب النطاق إلا عندما يُسمح لهذا المستوى بالعمل على البطارية، والبطارية غير مسموحة بعد.`,"admin.settings.allow_battery":`السماح بالبطارية`,"admin.settings.action_value":`القيمة`,"admin.tab.settings":`الإعدادات`,"admin.settings.section.options":`إعدادات الموقع`,"admin.settings.section.sources":`المصادر`,"admin.settings.section.input_groups":`مجموعات المدخل`,"admin.settings.section.tiers":`مستويات الأولوية`,"admin.settings.section.loads":`الأحمال`,"admin.settings.add_tier":`+ إضافة مستوى أولوية`,"admin.settings.add_load":`+ إضافة حمل`,"admin.settings.changed":`معدّل`,"admin.settings.problem":`{count} مشكلة`,"admin.settings.problems":`{count} مشكلات`,"admin.settings.will_be_removed":`سيُحذف`,"admin.settings.undo":`تراجع`,"admin.settings.remove":`حذف`,"admin.settings.revert":`التراجع عن تعديلات هذا العنصر`,"admin.settings.open_in_ha":`فتح في Home Assistant`,"admin.settings.move_up":`نقل {name} إلى الأعلى`,"admin.settings.move_down":`نقل {name} إلى الأسفل`,"admin.settings.drag":`اسحب لإعادة الترتيب`,"admin.settings.moved":`نُقل {name} إلى الموضع {position}`,"admin.settings.remove_tier_title":`حذف مستوى الأولوية {name}؟ ما زالت فيه أحمال.`,"admin.settings.move_loads_to":`نقل أحماله إلى`,"admin.settings.remove_loads_too":`حذفها أيضًا`,"admin.settings.action_reset":`تغيّر الهدف، لذلك أُعيد ضبط إجراء الفصل.`,"admin.settings.read_only_note":`تُعدَّل المصادر ومجموعات المدخل في Home Assistant حاليًا`,"admin.settings.row_menu":`إجراءات إضافية`,"admin.settings.new_tier":`مستوى أولوية جديد`,"admin.settings.new_load":`حمل جديد`,"admin.settings.sensors":`المستشعرات: {count}`,"admin.settings.members":`الأعضاء: {count}`,"admin.settings.suggest_failed":`تعذّر البحث عن هذا الهدف. اخترْه مجددًا بعد أن يصبح الكيان موجودًا.`},fr:{"common.not_set_up":`Load Shedder n'est pas configuré`,"common.site_missing":`Le site choisi est introuvable`,"common.several_sites":`Plusieurs sites trouvés. Le premier est affiché ; choisissez-en un dans les réglages de la carte.`,"common.showing_site":`Affichage : {name}.`,"common.unavailable":`Indisponible`,"common.error":`L'action a échoué : {message}`,"common.error_generic":`L'action a échoué`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Alimentation`,"supply.runtime":`il reste environ {hours}`,"supply.runtime_none":`il reste moins d'une minute`,"supply.monitor_only":`Observation seule : aucune charge n'est délestée`,"state.on":`Allumée`,"state.shed":`Délestée`,"state.restoring":`Rétablissement`,"state.override":`Forçage`,"state.locked_out":`Verrouillée`,"state.unmanaged":`Non gérée`,"state.undetermined":`Indéterminée`,"state.unavailable":`Indisponible`,"load.back":`Retour {eta}`,"load.override_until":`Forçage jusqu'à {time}`,"load.override":`Forçage`,"load.turn_on_now":`Allumer maintenant`,"load.turn_on_now_named":`Allumer maintenant · {duration}, {name}`,"load.keep_on_longer":`Ou la maintenir allumée plus longtemps`,"load.requested":`Demandé…`,"load.may_shed_again":`Peut être délestée de nouveau si l'alimentation est en surcharge.`,"load.override_unavailable":`Forçage indisponible`,"override.automatic":`Automatique`,"override.keep_on":`Garder allumée {duration}`,"override.keep_off":`Garder éteinte`,"pause.title":`Mettre le délestage en pause`,"pause.for":`Pause de {duration}`,"pause.resume":`Reprendre`,"pause.active":`Le délestage est en pause`,"generator.title":`Groupe électrogène`,"generator.start":`Démarrer le groupe électrogène`,"generator.stop":`Arrêter le groupe électrogène`,"generator.state.idle":`À l'arrêt`,"generator.state.start_requested":`Démarrage demandé`,"generator.state.starting":`Démarrage`,"generator.state.running":`En marche`,"generator.state.cooldown":`Refroidissement`,"generator.state.failed":`En échec`,"generator.state.unavailable":`Indisponible`,"tier.heading":`Palier : {name}`,"tier.none":`Sans palier`,"loads.title":`Charges`,"loads.empty":`Aucune charge à afficher`,"recent.title":`Actions récentes`,"recent.empty":`Aucune action récente`,"recent.unavailable":`Les actions récentes ne sont pas encore disponibles`,"banner.connection_lost":`Connexion perdue`,"banner.reload_needed":`L'intégration a été mise à jour. Rechargez cette page.`,"banner.reload":`Recharger`,"panel.site":`Site`,"panel.admin":`Administration`,"panel.menu":`Menu`,"panel.connecting":`Connexion aux mises à jour en direct…`,"card.site":`Site`,"card.title":`Titre`,"card.show_generators":`Afficher les groupes électrogènes`,"card.show_pause":`Afficher la commande de pause`,"admin.tab.overview":`Vue d'ensemble`,"admin.tab.trace":`Trace`,"admin.site":`Site`,"admin.sites_empty":`Aucun site configuré`,"admin.not_admin":`Ce panneau est réservé aux administrateurs`,"admin.title":`Administration de Load Shedder`,"admin.check.supply":`Alimentation`,"admin.check.tier":`Palier de priorité`,"admin.check.guard":`Protection contre la surcharge`,"admin.check.restore":`Rétablissement`,"admin.check.lockout":`Verrouillage`,"admin.check.override":`Forçage`,"admin.check.release":`Levée du délestage`,"admin.check.monitor_only":`Observation seule`,"admin.result.ok":`OK`,"admin.result.blocks":`Bloque`,"admin.result.info":`Remarque`,"admin.why.title":`Pourquoi maintenant`,"admin.why.eta":`Prévu {time}`,"admin.source.title":`Sources`,"admin.source.available":`Disponible`,"admin.source.connected":`Connecté`,"admin.source.starting":`Démarrage`,"admin.source.flow":`Flux`,"admin.source.headroom":`Puissance disponible`,"admin.source.update_interval":`Intervalle de mise à jour`,"admin.source.yes":`Oui`,"admin.source.no":`Non`,"admin.source.unknown":`Inconnu`,"admin.action.release_all":`Rétablir tout`,"admin.action.cancel_release":`Annuler le rétablissement`,"admin.action.monitor_only_on":`Activer l'observation seule`,"admin.action.monitor_only_off":`Désactiver l'observation seule`,"admin.action.clear_lockout":`Lever le verrouillage`,"admin.action.clear_failed_start":`Effacer l'échec de démarrage`,"admin.action.export":`Exporter`,"admin.action.confirm":`Confirmer`,"admin.action.cancel":`Annuler`,"admin.confirm.release_all":`Rétablir toutes les charges délestées ? Elles sont rétablies l'une après l'autre et l'alimentation peut être en surcharge.`,"admin.confirm.monitor_only_on":`Activer l'observation seule ? Rien n'est commuté tant que vous ne la désactivez pas.`,"admin.confirm.monitor_only_off":`Désactiver l'observation seule ? Les charges sont de nouveau commutées.`,"admin.banner.removed":`Ce site a été supprimé. Choisissez un autre site.`,"admin.banner.site_not_loaded":`Le site demandé n'est pas chargé. Le premier site est affiché à la place.`,"admin.banner.render_error":`Cette vue n'a pas pu être affichée. Utilisez plutôt les actions load_shedder.* des outils de développement.`,"admin.empty.loads":`Aucune charge`,"admin.empty.sources":`Aucune source`,"admin.empty.tiers":`Aucun palier`,"admin.empty.checks":`Aucune vérification`,"admin.empty.trace":`Aucune décision enregistrée`,"admin.trace.title":`Trace des décisions`,"admin.trace.filter":`Filtre`,"admin.trace.filter.all":`Tout`,"admin.trace.filter.applied":`Appliqué`,"admin.trace.filter.would":`Aurait été appliqué`,"admin.trace.filter.refused":`Refusé`,"admin.trace.filter.failed":`En échec`,"admin.export.title":`Exporter la configuration`,"admin.export.failed":`L'export a échoué : {message}`,"admin.supply.candidates":`Candidats : {names}`,"admin.supply.evidence":`Indices : {text}`,"admin.source.interval_value":`{n} s`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.cap":`Limite active : {value} W`,"admin.source.over_target":`Au-dessus de la cible`,"admin.source.over_cap":`Au-dessus de la limite active`,"admin.battery.line":`Batterie {soc} %`,"admin.battery.runtime":`Autonomie de la batterie {hours} h`,"admin.tier.allowed":`Autorisé`,"admin.tier.shed":`Délesté`,"admin.tier.level":`Niveau {level}`,"admin.load.tier_missing":`Palier introuvable`,"admin.load.why_toggle":`Pourquoi maintenant : {name}`,"admin.trace.filter_target":`Cible`,"admin.trace.filter_outcome":`Résultat`,"admin.trace.target_removed":`Cible supprimée`,"admin.trace.show_forget":`Afficher les entrées internes`,"admin.trace.action.shed":`Délestage`,"admin.trace.action.restore":`Rétablissement`,"admin.trace.action.gen_start":`Démarrage du groupe électrogène`,"admin.trace.action.gen_stop":`Arrêt du groupe électrogène`,"admin.trace.action.forget":`Oubli`,"admin.source.binding_w":`Limité par la puissance`,"admin.source.binding_a":`Limité par le courant`,"admin.status.overload":`Surcharge`,"admin.status.no_overload":`Pas de surcharge`,"admin.status.shed_level":`Niveau de délestage {level}`,"admin.status.paused_until":`En pause jusqu'à {time}`,"admin.status.release_active":`Rétablissement en cours`,"admin.banner.monitor_only":`L'observation seule est activée. Rien n'est commuté.`,"admin.release.none_shed":`Aucune charge délestée`,"admin.toolbar.monitor_only":`Observation seule`,"admin.toolbar.on":`Activée`,"admin.toolbar.off":`Désactivée`,"admin.confirm.title":`Confirmation`,"admin.sites_loading":`Chargement des sites…`,"admin.field.default":`(par défaut)`,"admin.field.not_a_number":`Saisissez un nombre.`,"admin.field.remove_value":`Retirer {value}`,"admin.field.add_value":`Ajouter`,"admin.field.none":`Non défini`,"admin.field.on":`Activé`,"admin.field.off":`Désactivé`,"admin.picker.search":`Rechercher par nom ou identifiant d'entité`,"admin.picker.no_match":`Aucune entité correspondante.`,"admin.picker.narrow":`Saisissez pour affiner la liste`,"admin.picker.used_by":`Utilisé par {name}`,"admin.picker.missing":`Introuvable`,"admin.picker.remove":`Retirer {name}`,"admin.live.unavailable":`Indisponible`,"admin.error.action_required":`Choisissez ce qu'il faut faire lors du délestage de cette charge.`,"admin.error.allowed_sources_required":`Choisissez au moins une source.`,"admin.error.band_hysteresis":`«\xA0Rétablir au-dessus de\xA0» doit être supérieur à «\xA0Délester sous\xA0».`,"admin.error.band_incomplete":`Saisissez les deux valeurs ou aucune.`,"admin.error.battery_exists":`Le site a déjà une batterie.`,"admin.error.battery_level_required":`Choisissez un capteur d'état de charge ou un capteur de tension.`,"admin.error.cap_required":`Saisissez un courant maximal ou une puissance maximale.`,"admin.error.entity_in_use":`Une autre charge gère déjà cette entité.`,"admin.error.evidence_required":`Choisissez au moins un capteur qui indique si l'alimentation est présente\xA0: capteur de puissance, de courant ou de tension, capteur marche/arrêt ou capteur de statut.`,"admin.error.hold_needs_switch":`Le mode «\xA0Maintien\xA0» nécessite une sortie de type interrupteur ou entrée logique. Choisissez-en une, ou passez en mode «\xA0Impulsion\xA0».`,"admin.error.house_load_entity_required":`Choisissez le capteur de consommation de la maison.`,"admin.error.invalid_duration":`Saisissez un nombre entier de minutes supérieur à 0.`,"admin.error.invalid_format":`Cette valeur n'est pas valide.`,"admin.error.invalid_position_map":`Associez chaque état à l'un des membres.`,"admin.error.invalid_state_map":`Utilisez uniquement connected, running, starting ou off comme valeurs, dans une liste de paires état\xA0: valeur.`,"admin.error.level_in_use":`Un autre palier a déjà ce niveau.`,"admin.error.member_in_other_group":`Une source ne peut être que dans un seul groupe.`,"admin.error.members_required":`Choisissez au moins deux sources.`,"admin.error.min_v_above_nominal":`La tension minimale ne doit pas dépasser la tension nominale.`,"admin.error.name_required":`Saisissez un nom.`,"admin.error.out_of_range":`En dehors de la plage autorisée.`,"admin.error.preferred_required":`Choisissez la source préférée parmi les membres.`,"admin.error.preset_needs_percent":`Les préréglages sont en pourcentage. Saisissez vous-même les tensions pour une batterie mesurée en volts.`,"admin.error.rated_required":`Saisissez la puissance nominale, supérieure à 0\xA0W.`,"admin.error.role_taken":`Ce capteur a le même rôle qu'un autre capteur choisi. Choisissez un seul capteur par rôle.`,"admin.error.sensor_unusable":`Ce capteur ne peut pas être utilisé ici. Choisissez un capteur de puissance, de courant ou de tension, un capteur marche/arrêt ou un capteur de statut.`,"admin.error.threshold_required":`Un capteur de tension nécessite un seuil.`,"admin.error.tier_missing":`Ce palier n'existe plus.`,"admin.error.tolerant_incomplete":`Une limite tolérante nécessite la surcharge admise et la durée pendant laquelle elle est admise.`,"admin.error.value_required":`Choisissez une valeur.`,"admin.error.unknown":`Problème : {code}`,"admin.settings.advanced":`Avancé`,"admin.settings.topic.options.general":`Général`,"admin.settings.topic.options.house_load":`Consommation de la maison`,"admin.settings.topic.options.advanced":`Délais`,"admin.settings.topic.tier.tier":`Palier de priorité`,"admin.settings.topic.tier.advanced":`Plage batterie et règles`,"admin.settings.topic.load.target":`Cible`,"admin.settings.topic.load.action":`Action de délestage`,"admin.settings.topic.load.power":`Puissance`,"admin.settings.topic.load.advanced":`Réglages`,"admin.field.options.margin_w":`Marge de sécurité`,"admin.field.options.nominal_v":`Tension nominale`,"admin.field.options.battery_floor_pct":`Seuil bas de la batterie`,"admin.field.options.notify_targets":`Destinataires des notifications`,"admin.field.options.override_durations_min":`Durées de forçage`,"admin.field.options.pause_durations_min":`Durées de pause`,"admin.field.options.house_load.mode":`Source`,"admin.field.options.house_load.entity_id":`Capteur de consommation de la maison`,"admin.field.options.restore_gap_s":`Délai entre rétablissements`,"admin.field.options.settle_s":`Temps de stabilisation`,"admin.field.options.slow_sensor_warn_s":`Alerte capteur lent`,"admin.field.options.notify_rate_limit_s":`Limite de fréquence des notifications`,"admin.field.tier.name":`Nom`,"admin.field.tier.level":`Niveau`,"admin.field.tier.allowed_sources":`Sources autorisées`,"admin.field.tier.preset":`Préréglage`,"admin.field.tier.shed_below":`Délester sous`,"admin.field.tier.restore_above":`Rétablir au-dessus de`,"admin.field.tier.band_applies_on":`Appliquer la plage sur`,"admin.field.tier.permission_entity":`Autorisation`,"admin.field.tier.surplus_min_w":`Surplus minimal`,"admin.field.tier.stale_policy":`Quand les mesures sont périmées`,"admin.field.load.name":`Nom`,"admin.field.load.entity_id":`Entité cible`,"admin.field.load.tier_id":`Palier`,"admin.field.load.order":`Ordre`,"admin.field.load.action":`Action`,"admin.field.load.power_entity":`Capteur de puissance`,"admin.field.load.current_entity":`Capteur de courant`,"admin.field.load.rated_w":`Puissance nominale`,"admin.field.load.surge_factor":`Facteur d'appel`,"admin.field.load.min_on_s":`Durée minimale d'allumage`,"admin.field.load.min_off_s":`Durée minimale d'arrêt`,"admin.field.load.related_entities":`Entités associées`,"admin.field.load.override_allowed":`Autoriser le forçage manuel`,"admin.field.choice.house_load_mode.none":`Non utilisée`,"admin.field.choice.house_load_mode.measured":`Mesurée par un capteur`,"admin.field.choice.house_load_mode.derived":`Déduite de l'alimentation`,"admin.field.choice.house_load_mode.sum_of_loads":`Somme des charges gérées`,"admin.field.choice.stale_policy.hold":`Laisser les charges en l'état`,"admin.field.choice.stale_policy.shed":`Délester les charges`,"admin.field.choice.tier_preset.none":`Aucun préréglage`,"admin.field.choice.tier_preset.conservative":`Prudent (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Équilibré (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Agressif (45 / 60)`,"admin.field.choice.tier_preset.custom":`Personnalisé`,"admin.field.choice.shed_action.turn_off":`Éteindre`,"admin.field.choice.shed_action.set_hvac_mode":`Régler le mode CVC`,"admin.field.choice.shed_action.set_preset":`Régler le préréglage`,"admin.field.choice.shed_action.set_temperature":`Régler la température`,"admin.field.choice.shed_action.set_operation_mode":`Régler le mode de fonctionnement`,"admin.field.choice.shed_action.set_water_temperature":`Régler la température de l'eau`,"admin.field.choice.shed_action.set_number":`Régler le nombre`,"admin.field.choice.shed_action.set_option":`Sélectionner une option`,"admin.settings.allow_battery_hint":`La plage ne compte que si ce palier peut fonctionner sur batterie, et la batterie n'est pas encore autorisée.`,"admin.settings.allow_battery":`Autoriser la batterie`,"admin.settings.action_value":`Valeur`,"admin.tab.settings":`Paramètres`,"admin.settings.section.options":`Paramètres du site`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Groupes d'entrée`,"admin.settings.section.tiers":`Paliers`,"admin.settings.section.loads":`Charges`,"admin.settings.add_tier":`+ Ajouter un palier`,"admin.settings.add_load":`+ Ajouter une charge`,"admin.settings.changed":`modifié`,"admin.settings.problem":`{count} problème`,"admin.settings.problems":`{count} problèmes`,"admin.settings.will_be_removed":`sera supprimé`,"admin.settings.undo":`Annuler la suppression`,"admin.settings.remove":`Supprimer`,"admin.settings.revert":`Annuler les modifications de cet élément`,"admin.settings.open_in_ha":`Ouvrir dans Home Assistant`,"admin.settings.move_up":`Monter {name}`,"admin.settings.move_down":`Descendre {name}`,"admin.settings.drag":`Glisser pour réordonner`,"admin.settings.moved":`{name} déplacé à la position {position}`,"admin.settings.remove_tier_title":`Supprimer le palier {name} ? Il contient encore des charges.`,"admin.settings.move_loads_to":`Déplacer ses charges vers`,"admin.settings.remove_loads_too":`Les supprimer aussi`,"admin.settings.action_reset":`La cible a changé, l'action de délestage a donc été réinitialisée.`,"admin.settings.read_only_note":`Les sources et les groupes d'entrée se modifient pour l'instant dans Home Assistant`,"admin.settings.row_menu":`Autres actions`,"admin.settings.new_tier":`Nouveau palier`,"admin.settings.new_load":`Nouvelle charge`,"admin.settings.sensors":`Capteurs : {count}`,"admin.settings.members":`Membres : {count}`,"admin.settings.suggest_failed":`Impossible de rechercher cette cible. Choisissez-la à nouveau quand l'entité existera.`}},on=new Set([`ar`]);function sn(e,t){let n=e.toLowerCase().split(/[-_]/)[0]??``,r=n===`ar`||n===`fr`?n:`en`,i=t[r]??{},a=t.en??{};return{t:(e,t)=>{let n=i[e]??a[e]??e;return t===void 0?n:n.replace(/\{(\w+)\}/g,(e,n)=>n in t?String(t[n]):e)},dir:on.has(r)?`rtl`:`ltr`,lang:r}}function H(e){return sn(e,an)}var U={numberingSystem:`latn`};function cn(e){let t={numeric:`always`,style:`short`,...U};try{return new Intl.RelativeTimeFormat(e,t)}catch{return new Intl.RelativeTimeFormat(`en`,t)}}function ln(e,t){let n=Math.floor(e/60),r=e%60;return n===0?t(`duration.min`,{n:r}):r===0?t(`duration.hour`,{n}):t(`duration.hour_min`,{h:n,m:r})}function un(e,t,n,r){if(e===void 0)return``;let i=Date.parse(e);if(Number.isNaN(i))return``;let a=(i-t.getTime())/1e3;return a>0?`${function(e){let t=e.formatToParts(1234567,`minute`),n=t.findIndex(e=>e.type===`integer`);return t.slice(0,Math.max(n,0)).map(e=>e.value).join(``)}(cn(n))}${ln(Math.ceil(a/60),r)}`:``}function dn(e,t){let n=new Date(e);if(Number.isNaN(n.getTime()))return``;let r={timeStyle:`short`,...U};try{return new Intl.DateTimeFormat(t,r).format(n)}catch{return new Intl.DateTimeFormat(`en`,r).format(n)}}function er(e,t,n){let r=new Date(e);if(Number.isNaN(r.getTime()))return``;if(r.toDateString()===t.toDateString())return dn(e,n);let i={weekday:`short`,day:`numeric`,month:`short`,...r.getFullYear()===t.getFullYear()?{}:{year:`numeric`},hour:`numeric`,minute:`2-digit`,...U};try{return new Intl.DateTimeFormat(n,i).format(r)}catch{return new Intl.DateTimeFormat(`en`,i).format(r)}}function tr(e,t){if(!e.startsWith(t))return;let n=e.slice(t.length),r=/^\d+$/.test(n)?Number(n):NaN;return r>0?r:void 0}function nr(e,t){if(e===`automatic`)return t(`override.automatic`);if(e===`keep_off`)return t(`override.keep_off`);let n=tr(e,`keep_on_`);return n===void 0?e:t(`override.keep_on`,{duration:ln(n,t)})}function W(e){return e instanceof Error?e.message:typeof e==`string`?e:typeof e==`object`&&e&&`message`in e&&typeof e.message==`string`?e.message:``}function rr(e){return e.callWS({type:`load_shedder/version`})}var G=[rn,o`
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    h3,
    h4 {
      margin-block: 8px 4px;
      margin-inline: 0;
    }
    .ls-section {
      margin-block-end: 16px;
    }
    .ls-item {
      border-block-end: 1px solid var(--ls-divider);
      padding-block: 4px;
    }
    .ls-item:last-child {
      border-block-end: none;
    }
    .ls-result-blocks {
      font-weight: 700;
    }
    select {
      box-sizing: border-box;
      min-block-size: 48px;
      padding-inline: 8px;
      font: inherit;
      color: var(--ls-text);
      background: var(--ls-surface);
      border: 1px solid var(--ls-divider);
      border-radius: var(--ls-radius);
    }
  `];V(`ls-admin-confirm`,class extends R{static{this.properties={open:{type:Boolean},title:{type:String},body:{type:String},confirmLabel:{type:String},cancelLabel:{type:String}}}static{this.styles=[...G,o`
      .ls-confirm {
        padding-block: 12px;
        padding-inline: 16px;
        border: 2px solid var(--ls-warning);
        border-radius: var(--ls-radius);
        background: var(--ls-surface);
      }
      .ls-confirm:focus {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.open=!1,this.title=``,this.body=``,this.confirmLabel=``,this.cancelLabel=``}updated(e){this.open&&e.has(`open`)&&this.renderRoot.querySelector(`[role=alertdialog]`)?.focus()}keydown(e){e.key===`Escape`&&(e.stopPropagation(),B(this,`ls-cancel`,void 0))}render(){return this.open?k`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-confirm-title"
      aria-describedby="ls-confirm-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${z(`mdi:alert-circle-outline`)}<strong id="ls-confirm-title" class="ls-grow">${this.title}</strong>
      </div>
      <div id="ls-confirm-body" class="ls-text">${this.body}</div>
      <div class="ls-row">
        <button type="button" class="ls-primary" @click=${()=>B(this,`ls-confirm`,void 0)}>
          ${this.confirmLabel}
        </button>
        <button type="button" @click=${()=>B(this,`ls-cancel`,void 0)}>${this.cancelLabel}</button>
      </div>
    </div>`:j}});var ir={ok:`mdi:check-circle`,blocks:`mdi:close-circle`,info:`mdi:information-outline`};V(`ls-admin-load-why`,class extends R{static{this.properties={checks:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=G}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`}label(e){let t=this.t(`admin.check.${e}`);return t===`admin.check.${e}`?e:t}detail(e){return e.text!==null&&e.text!==``?e.text:Object.entries(e.params).map(([e,t])=>`${e}: ${String(t)}`).join(`, `)}eta(e){if(e.eta===null)return``;let t=un(e.eta,this.now,this.lang,this.t);return t===``?``:this.t(`admin.why.eta`,{time:t})}render(){let e=Array.isArray(this.checks)?this.checks:[];if(e.length===0)return k`<div class="ls-text ls-secondary">${this.t(`admin.empty.checks`)}</div>`;let t=this.t;return k`<ul>
      ${e.map(e=>{let n=this.detail(e),r=this.eta(e);return k`<li class="ls-item">
          <div class="ls-row">
            <strong>${this.label(e.key)}</strong>
            <span class="ls-state ls-result-${e.result}"
              >${z(ir[e.result]??`mdi:help-circle`)}<span
                >${t(`admin.result.${e.result}`)}</span
              ></span
            >
          </div>
          ${n===``?j:k`<div class="ls-text ls-secondary">${n}</div>`}
          ${r===``?j:k`<div class="ls-text ls-secondary">${r}</div>`}
        </li>`})}
    </ul>`}});var ar={on:`mdi:power-plug`,shed:`mdi:power-plug-off`,restoring:`mdi:clock-outline`,override:`mdi:check-circle`,locked_out:`mdi:lock`,unmanaged:`mdi:information-outline`,undetermined:`mdi:help-circle`,unavailable:`mdi:alert-circle-outline`};V(`ls-admin-overview`,class extends R{static{this.properties={overview:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},expanded:{state:!0}}}static{this.styles=G}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this.expanded=new Set}toggle(e){let t=new Set(this.expanded);t.delete(e)||t.add(e),this.expanded=t}action(e,t){B(this,`ls-admin-action`,{action:e,entityId:t})}fact(e,t){let n=this.t,[r,i]=t===!0?[`mdi:check-circle`,n(`admin.source.yes`)]:t===!1?[`mdi:close-circle`,n(`admin.source.no`)]:[`mdi:help-circle`,n(`admin.source.unknown`)];return k`<span class="ls-state">${z(r)}<span>${e}: ${i}</span></span>`}binding(e){let t=`admin.source.binding_${e}`,n=this.t(t);return n===t?e:n}source(e,t){let n=this.t,r=e.headroom,i=[];return r!=null&&(r.watts!==null&&i.push(n(`admin.source.watts`,{value:r.watts})),r.amps!==null&&i.push(n(`admin.source.amps`,{value:r.amps}))),k`<li class="ls-item" data-source=${e.id}>
      <div class="ls-row">
        <strong class="ls-grow">${e.name}</strong>
        ${this.fact(n(`admin.source.available`),e.available)}
        ${this.fact(n(`admin.source.connected`),e.connected)}
        ${e.starting?k`<span class="ls-state"
                >${z(`mdi:clock-outline`)}<span>${n(`admin.source.starting`)}</span></span
              >`:j}
      </div>
      <div class="ls-row ls-secondary">
        ${e.flow_w===null||e.flow_w===void 0?j:k`<span>${n(`admin.source.flow`)}: ${n(`admin.source.watts`,{value:e.flow_w})}</span>`}
        ${i.length===0?j:k`<span>${n(`admin.source.headroom`)}: ${i.join(` / `)}</span>`}
        ${r?.binding?k`<span>${this.binding(r.binding)}</span>`:j}
        ${t===null?j:k`<span>${n(`admin.source.cap`,{value:t})}</span>`}
        ${e.update_interval_s===null||e.update_interval_s===void 0?j:k`<span
                >${n(`admin.source.update_interval`)}:
                ${n(`admin.source.interval_value`,{n:e.update_interval_s})}</span
              >`}
      </div>
      ${r?.over_target?k`<div class="ls-state">
              ${z(`mdi:alert-circle-outline`)}<span>${n(`admin.source.over_target`)}</span>
            </div>`:j}
      ${r?.over_cap?k`<div class="ls-state">
              ${z(`mdi:alert-circle-outline`)}<span>${n(`admin.source.over_cap`)}</span>
            </div>`:j}
    </li>`}generator(e){let t=this.t,n=`generator.state.${e.state}`,r=t(n)===n?e.state:t(n),i=e.state===`failed`;return k`<li class="ls-item" data-generator=${e.id}>
      <div class="ls-row">
        <strong class="ls-grow">${e.name}</strong>
        <span class="ls-state"
          >${z(i?`mdi:alert-circle-outline`:`mdi:generator-stationary`)}<span>${r}</span></span
        >
        ${i&&e.entity_id!==null?k`<button type="button" @click=${()=>this.action(`clear_failed_start`,e.entity_id??``)}>
                ${t(`admin.action.clear_failed_start`)}
              </button>`:j}
      </div>
    </li>`}load(e){let t=this.t,n=this.expanded.has(e.id),r=`why-${e.id}`,i=un(e.eta??void 0,this.now,this.lang,t),a=`state.${e.state}`;return k`<li class="ls-item" data-load=${e.id}>
      <div class="ls-row">
        <strong class="ls-grow">${e.name}</strong>
        <span class="ls-state ls-state-${e.state}"
          >${z(ar[e.state]??`mdi:help-circle`)}<span
            >${t(a)===a?e.state:t(a)}</span
          ></span
        >
        ${e.state===`locked_out`&&e.entity_id!==null&&e.entity_id!==void 0?k`<button type="button" @click=${()=>this.action(`clear_lockout`,e.entity_id??``)}>
                ${t(`admin.action.clear_lockout`)}
              </button>`:j}
      </div>
      ${e.reason_text?k`<div class="ls-text ls-secondary">${e.reason_text}</div>`:j}
      ${i===``?j:k`<div class="ls-text ls-secondary">${t(`load.back`,{eta:i})}</div>`}
      ${e.override_mode?k`<div class="ls-text ls-secondary">${t(`load.override`)}: ${nr(e.override_mode,t)}</div>`:j}
      <button
        type="button"
        aria-expanded=${n?`true`:`false`}
        aria-controls=${r}
        @click=${()=>this.toggle(e.id)}
      >
        ${t(`admin.load.why_toggle`,{name:e.name})}
      </button>
      <div id=${r}>
        ${n?k`<ls-admin-load-why
                .checks=${e.why}
                .t=${t}
                .lang=${this.lang}
                .now=${this.now}
              ></ls-admin-load-why>`:j}
      </div>
    </li>`}tierBlock(e,t){let n=this.t,r=e?.allowed===!0;return k`<section class="ls-section" data-tier=${e?.id??`none`}>
      <div class="ls-row">
        <h4 class="ls-grow">
          ${e===void 0?n(`admin.load.tier_missing`):`${e.name} · ${n(`admin.tier.level`,{level:e.level})}`}
        </h4>
        ${e===void 0?j:k`<span class="ls-state"
                >${z(r?`mdi:check-circle`:`mdi:power-plug-off`)}<span
                  >${n(r?`admin.tier.allowed`:`admin.tier.shed`)}</span
                ></span
              >`}
      </div>
      ${e?.reason_text?k`<div class="ls-text ls-secondary">${e.reason_text}</div>`:j}
      <ul>
        ${t.map(e=>this.load(e))}
      </ul>
    </section>`}render(){let e=this.overview;if(e===void 0)return j;let t=this.t,n=[...e.tiers].sort((e,t)=>e.level-t.level),r=new Set(n.map(e=>e.id)),i=e.loads.filter(e=>!r.has(e.tier_id)),a=t=>e.active_headroom!=null&&e.active_headroom.source_id===t?e.active_headroom.cap_w:null;return k`
      <section class="ls-section">
        <h3>${t(`supply.title`)}</h3>
        <div class="ls-text"><strong>${e.supply.source===``?e.supply.state:e.supply.source}</strong></div>
        ${e.supply.evidence===``?j:k`<div class="ls-text ls-secondary">${t(`admin.supply.evidence`,{text:e.supply.evidence})}</div>`}
        ${e.supply.candidates.length===0?j:k`<div class="ls-text ls-secondary">
                ${t(`admin.supply.candidates`,{names:e.supply.candidates.join(`, `)})}
              </div>`}
        ${e.battery===null||e.battery===void 0?j:k`<div class="ls-row" data-battery>
                ${z(`mdi:battery`)}
                ${e.battery.soc===null?j:k`<span>${t(`admin.battery.line`,{soc:e.battery.soc})}</span>`}
                ${e.battery.runtime_h===null?j:k`<span class="ls-secondary"
                        >${t(`admin.battery.runtime`,{hours:e.battery.runtime_h})}</span
                      >`}
              </div>`}
      </section>
      <section class="ls-section">
        <h3>${t(`admin.source.title`)}</h3>
        ${e.sources.length===0?k`<div class="ls-text ls-secondary">${t(`admin.empty.sources`)}</div>`:k`<ul>
                ${e.sources.map(e=>this.source(e,a(e.id)))}
              </ul>`}
      </section>
      ${e.generators.length===0?j:k`<section class="ls-section">
              <h3>${t(`generator.title`)}</h3>
              <ul>
                ${e.generators.map(e=>this.generator(e))}
              </ul>
            </section>`}
      ${n.length===0&&i.length===0?k`<div class="ls-text ls-secondary">${t(`admin.empty.tiers`)}</div>`:j}
      ${n.map(t=>this.tierBlock(t,e.loads.filter(e=>e.tier_id===t.id)))}
      ${i.length===0?j:this.tierBlock(void 0,i)}
      ${e.loads.length===0?k`<div class="ls-text ls-secondary">${t(`admin.empty.loads`)}</div>`:j}
    `}});var or=[`applied`,`would`,`refused`,`failed`],sr={applied:`mdi:check-circle`,would:`mdi:information-outline`,refused:`mdi:alert-circle-outline`,failed:`mdi:close-circle`};function cr(e){return e.startsWith(`would_`)?`would`:e===`applied`||e===`already_off`||e===`was_off`||e===`no_snapshot`?`applied`:e===`snapshot_unavailable`?`refused`:`failed`}V(`ls-admin-trace`,class extends R{static{this.properties={records:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},target:{state:!0},outcome:{state:!0},showForget:{state:!0}}}static{this.styles=G}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this.target=`all`,this.outcome=`all`,this.showForget=!1}targetName(e){return e.target_name===``?this.t(`admin.trace.target_removed`):e.target_name}actionLabel(e){let t=`admin.trace.action.${e}`,n=this.t(t);return n===t?e:n}change(e,t){this[e]=t.target.value}render(){let e=this.t,t=(Array.isArray(this.records)?this.records:[]).filter(e=>this.showForget||e.action!==`forget`),n=new Map;for(let e of t)n.has(e.target)||n.set(e.target,this.targetName(e));let r=t.filter(e=>(this.target===`all`||e.target===this.target)&&(this.outcome===`all`||cr(e.outcome)===this.outcome)).sort((e,t)=>t.seq-e.seq);return k`
      <h3>${e(`admin.trace.title`)}</h3>
      <div class="ls-row">
        <label
          >${e(`admin.trace.filter_target`)}
          <select name="target" .value=${this.target} @change=${e=>this.change(`target`,e)}>
            <option value="all">${e(`admin.trace.filter.all`)}</option>
            ${[...n].sort((e,t)=>e[1].localeCompare(t[1],this.lang)).map(([e,t])=>k`<option value=${e} ?selected=${e===this.target}>${t}</option>`)}
          </select></label
        >
        <label
          >${e(`admin.trace.filter_outcome`)}
          <select name="outcome" .value=${this.outcome} @change=${e=>this.change(`outcome`,e)}>
            <option value="all">${e(`admin.trace.filter.all`)}</option>
            ${or.map(t=>k`<option value=${t} ?selected=${t===this.outcome}>${e(`admin.trace.filter.${t}`)}</option>`)}
          </select></label
        >
        <button
          type="button"
          aria-pressed=${this.showForget?`true`:`false`}
          @click=${()=>this.showForget=!this.showForget}
        >
          ${e(`admin.trace.show_forget`)}
        </button>
      </div>
      ${r.length===0?k`<div class="ls-text ls-secondary">${e(`admin.empty.trace`)}</div>`:k`<ul>
              ${r.map(t=>{let n=cr(t.outcome);return k`<li class="ls-item">
                  <div class="ls-row">
                    <time datetime=${t.time}>${er(t.time,this.now,this.lang)}</time>
                    <strong class="ls-grow">${this.targetName(t)}</strong>
                    <span>${this.actionLabel(t.action)}</span>
                    <span class="ls-state"
                      >${z(sr[n])}<span>${e(`admin.trace.filter.${n}`)}</span></span
                    >
                  </div>
                  ${t.text===``?j:k`<div class="ls-text ls-secondary">${t.text}</div>`}
                </li>`})}
            </ul>`}
    `}});var K=e=>typeof e==`object`&&!!e&&!Array.isArray(e),q=e=>typeof e==`string`,J=e=>Array.isArray(e)?e.filter(K):[],Y=e=>J(e).filter(e=>q(e.id)),X=(e,t=``)=>q(e)?e:t,Z=e=>q(e)?e:null,Q=e=>typeof e==`number`&&Number.isFinite(e)?e:0,$=e=>e===!0;function lr(e){return{...e,reason:Z(e.reason),text:Z(e.text),eta:Z(e.eta),params:K(e.params)?e.params:{}}}function ur(e){return{...e,level:Q(e.level)}}function dr(e){let t=J(e.why).filter(e=>q(e.key)&&q(e.result)).map(lr);return{...e,why:t,tier_level:Q(e.tier_level),entity_id:Z(e.entity_id),reason_text:Z(e.reason_text),eta:Z(e.eta),override_mode:Z(e.override_mode),override_until:Z(e.override_until)}}function ei(e){return{...e,entity_id:Z(e.entity_id)}}function ti(e){var t,n;let r=K(e)?e:{};return{...r,supply:(t=r.supply,n=K(t)?t:{},{state:X(n.state,`undetermined`),source:X(n.source),candidates:Array.isArray(n.candidates)?n.candidates.filter(q):[],evidence:X(n.evidence)}),sources:Y(r.sources),generators:Y(r.generators).map(ei),active_headroom:K(r.active_headroom)?r.active_headroom:null,tiers:Y(r.tiers).map(ur),loads:Y(r.loads).map(dr),shed_level:Q(r.shed_level),overload:$(r.overload),monitor_only:$(r.monitor_only),release_active:$(r.release_active)}}function ni(e){return{...e,reason_params:K(e.reason_params)?e.reason_params:{}}}async function ri(e){return J((await e.callWS({type:`load_shedder/admin/sites`})).sites).filter(e=>q(e.entry_id)&&q(e.name))}function ii(e,t,n){return e.connection.subscribeMessage(e=>n(K(e)&&e.removed===!0?{removed:!0}:ti(e)),{type:`load_shedder/admin/subscribe_overview`,entry_id:t},{resubscribe:!1})}function ai(e,t,n){return e.connection.subscribeMessage(e=>{var t,r;return n((t=K(e)?e:{},r={records:J(t.records).filter(e=>typeof e.seq==`number`&&q(e.text)).map(ni)},t.reset===!0&&(r.reset=!0),t.removed===!0&&(r.removed=!0),r))},{type:`load_shedder/admin/subscribe_trace`,entry_id:t},{resubscribe:!1})}function oi(e,t){return e.callWS({type:`load_shedder/admin/export`,entry_id:t})}var si=1e3,ci=3e4,li=3e4,ui=1e3,di=1e3;function ea(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,`-`).replace(/^-+|-+$/g,``)||`site`}function ta(e){let t=e=>String(e).padStart(2,`0`);return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}`}V(`load-shedder-admin-panel`,class extends R{static{this.properties={narrow:{type:Boolean},route:{attribute:!1},panel:{attribute:!1},_sites:{state:!0},_selected:{state:!0},_overview:{state:!0},_records:{state:!0},_tab:{state:!0},_removed:{state:!0},_missing:{state:!0},_lost:{state:!0},_build:{state:!0},_error:{state:!0},_pending:{state:!0}}}static{this.styles=[...G,o`
      :host {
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
      .ls-body {
        display: grid;
        gap: var(--ls-gap);
        max-inline-size: 1100px;
        margin-inline: auto;
        padding-block: 16px;
        padding-inline: 16px;
      }
      .ls-toolbar,
      .ls-tabs,
      .ls-status {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-gap);
      }
      .ls-toolbar button,
      .ls-tabs button,
      .ls-header button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      .ls-tabs button[aria-selected="true"] {
        font-weight: 700;
        border-block-end: 3px solid var(--ls-accent);
      }
      .ls-state {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
    `]}constructor(){super(),this.reload=()=>location.reload(),this._translator=H(`en`),this._now=new Date,this._running=!1,this._generation=0,this._unsubs=[],this._attempt=0,this._onDisconnected=()=>{this._running&&(this._lost=!0)},this._onReady=()=>{let e=this._hass,t=this._selected;this._running&&e!==void 0&&(this._readBuild(e),t!==void 0&&this._open(e,t))},this.narrow=!1,this._sites=void 0,this._selected=void 0,this._overview=void 0,this._records=[],this._tab=`overview`,this._removed=!1,this._missing=!1,this._lost=!1,this._build=``,this._error=void 0,this._pending=void 0}set hass(e){this._hass?.language!==e.language&&(this._translator=H(e.language)),this._hass=e,this._start(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),this._start()}disconnectedCallback(){super.disconnectedCallback(),this._stop()}_start(){let e=this._hass;if(this._running||e===void 0||!this.isConnected||e.user?.is_admin===!1)return;this._running=!0,this._listening=e.connection,this._listening?.addEventListener?.(`disconnected`,this._onDisconnected),this._listening?.addEventListener?.(`ready`,this._onReady),this._clock=setInterval(()=>{this._now=new Date,this.requestUpdate()},li),this._readBuild(e);let t=this._generation;ri(e).then(e=>{if(t!==this._generation||!this._running)return;this._sites=[...e].sort((e,t)=>e.name.localeCompare(t.name));let n=new URLSearchParams(location.search).get(`config_entry`),r=this._sites.find(e=>e.entry_id===n);this._missing=n!==null&&r===void 0&&this._sites.length>0;let i=r??this._sites[0];i!==void 0&&this._select(i.entry_id)},e=>{t===this._generation&&(this._sites=[],this._error=W(e))})}_stop(){this._running=!1,this._generation+=1,this._listening?.removeEventListener?.(`disconnected`,this._onDisconnected),this._listening?.removeEventListener?.(`ready`,this._onReady),this._listening=void 0,this._clock!==void 0&&clearInterval(this._clock),this._clock=void 0,this._closeSubscriptions(),this._attempt=0}_closeSubscriptions(){this._retry!==void 0&&clearTimeout(this._retry),this._retry=void 0;let e=this._unsubs;this._unsubs=[];for(let t of e)try{Promise.resolve(t()).catch(()=>void 0)}catch{}}_select(e){let t=this._hass;this._selected=e,this._overview=void 0,this._records=[],this._removed=!1,this._pending=void 0,t!==void 0&&this._open(t,e)}_open(e,t){this._closeSubscriptions();let n=++this._generation;this._attempt=0,this._connect(e,t,n)}_connect(e,t,n){let r=()=>n===this._generation;this._records=[],Promise.allSettled([ii(e,t,e=>{r()&&this._onOverview(e)}),ai(e,t,e=>{r()&&this._onTrace(e)})]).then(i=>{let a=i.flatMap(e=>e.status===`fulfilled`?[e.value]:[]);if(!r()){for(let e of a)e();return}if(a.length===i.length){this._unsubs=a,this._attempt=0,this._lost=!1;return}for(let e of a)e();this._lost=!0;let o=Math.min(si*2**this._attempt,ci);this._attempt+=1,this._retry=setTimeout(()=>{this._retry=void 0,r()&&this._connect(this._hass??e,t,n)},o)})}_readBuild(e){this._generation,rr(e).then(e=>{this._running&&typeof e?.build==`string`&&(this._build=e.build)},()=>void 0)}_onOverview(e){this._lost=!1,`removed`in e?(this._removed=!0,this._overview=void 0):this._overview=e}_onTrace(e){if(this._lost=!1,e.removed===!0)return;let t=e.reset===!0?e.records:[...this._records,...e.records];this._records=t.length>di?t.slice(-1e3):t}_siteName(){return this._overview?.name??this._sites?.find(e=>e.entry_id===this._selected)?.name??``}async _service(e,t,n){try{await this._hass?.callService(`load_shedder`,e,t,n,!1),this._error=void 0}catch(e){let t=W(e);this._error=t===``?this._translator.t(`common.error_generic`):this._translator.t(`common.error`,{message:t})}}_ask(e,t){this._trigger=t.currentTarget,this._pending=e}async _closeConfirm(){let e=this._trigger;this._pending=void 0,this._trigger=void 0,await this.updateComplete,e?.isConnected&&e.focus()}async _confirmed(){let e=this._pending,t=this._selected;e!==void 0&&t!==void 0&&(await this._closeConfirm(),e.kind===`release_all`?await this._service(`release_all`,{config_entry_id:t}):await this._service(`set_monitor_only`,{config_entry_id:t,enabled:e.enabled}))}_onAction(e){let{action:t,entityId:n}=e.detail;this._service(t,{},{entity_id:n})}async _export(){let e=this._hass,t=this._selected;if(e!==void 0&&t!==void 0)try{let n=await oi(e,t),r=new Blob([JSON.stringify(n,null,2)],{type:`application/json`}),i=URL.createObjectURL(r),a=document.createElement(`a`);a.href=i,a.download=`load-shedder-${ea(this._siteName())}-${ta(new Date)}.json`,a.hidden=!0,document.body.append(a),a.click(),a.remove(),setTimeout(()=>URL.revokeObjectURL(i),ui),this._error=void 0}catch(e){this._error=this._translator.t(`admin.export.failed`,{message:W(e)})}}willUpdate(){this.setAttribute(`dir`,this._translator.dir)}_header(){let{t:e}=this._translator,t=this._sites??[];return k`<div class="ls-header">
      ${this.narrow?k`<button
              type="button"
              aria-label=${e(`panel.menu`)}
              @click=${()=>B(this,`hass-toggle-menu`,void 0)}
            >
              ${z(`mdi:menu`)}
            </button>`:j}
      <div class="ls-header-title">
        ${e(`admin.title`)}${this._siteName()===``?j:k` · ${this._siteName()}`}
      </div>
      ${t.length>1?k`<select
              aria-label=${e(`admin.site`)}
              @change=${e=>{this._missing=!1,this._select(e.target.value)}}
            >
              ${t.map(e=>k`<option value=${e.entry_id} ?selected=${e.entry_id===this._selected}>${e.name}</option>`)}
            </select>`:j}
    </div>`}_banners(){let{t:e}=this._translator;return k`
      ${this._build!==``&&this._build!==`497fd90c09ee`?k`<ls-banner
              kind="warning"
              .text=${e(`banner.reload_needed`)}
              .actionLabel=${e(`banner.reload`)}
              @ls-banner-action=${()=>this.reload()}
            ></ls-banner>`:j}
      ${this._lost?k`<ls-banner kind="warning" .text=${e(`banner.connection_lost`)}></ls-banner>`:j}
      ${this._error===void 0?j:k`<ls-banner kind="warning" .text=${this._error}></ls-banner>`}
      ${this._removed?k`<ls-banner kind="warning" .text=${e(`admin.banner.removed`)}></ls-banner>`:j}
      ${this._missing?k`<ls-banner kind="warning" .text=${e(`admin.banner.site_not_loaded`)}></ls-banner>`:j}
      ${this._overview?.monitor_only===!0?k`<ls-banner kind="info" .text=${e(`admin.banner.monitor_only`)}></ls-banner>`:j}
    `}_statusLine(e){let{t,lang:n}=this._translator,r=(e,t)=>k`<span class="ls-state">${z(e)}<span>${t}</span></span>`;return k`<div class="ls-status">
      ${e.overload?r(`mdi:alert-circle-outline`,t(`admin.status.overload`)):r(`mdi:check-circle`,t(`admin.status.no_overload`))}
      ${r(`mdi:stairs-down`,t(`admin.status.shed_level`,{level:e.shed_level}))}
      ${e.paused_until===null||e.paused_until===void 0?j:r(`mdi:pause-circle`,t(`admin.status.paused_until`,{time:dn(e.paused_until,n)}))}
      ${e.release_active?r(`mdi:clock-outline`,t(`admin.status.release_active`)):j}
    </div>`}_toolbar(e){let{t}=this._translator,n=e.loads.some(e=>e.state===`shed`),r=e.monitor_only;return k`<div class="ls-toolbar">
      <button
        type="button"
        role="switch"
        aria-checked=${r?`true`:`false`}
        @click=${e=>this._ask({kind:`monitor_only`,enabled:!r},e)}
      >
        ${z(r?`mdi:toggle-switch`:`mdi:toggle-switch-off-outline`)}
        ${t(`admin.toolbar.monitor_only`)}: ${t(r?`admin.toolbar.on`:`admin.toolbar.off`)}
      </button>
      ${e.release_active?k`<button
              type="button"
              @click=${()=>void this._service(`cancel_release`,{config_entry_id:e.entry_id})}
            >
              ${z(`mdi:close-circle-outline`)} ${t(`admin.action.cancel_release`)}
            </button>`:k`<button
                type="button"
                ?disabled=${!n}
                @click=${e=>this._ask({kind:`release_all`},e)}
              >
                ${z(`mdi:power-plug`)} ${t(`admin.action.release_all`)}
              </button>
              ${n?j:k`<span class="ls-secondary">${t(`admin.release.none_shed`)}</span>`}`}
      <button type="button" @click=${()=>void this._export()}>
        ${z(`mdi:download`)} ${t(`admin.action.export`)}
      </button>
    </div>`}_confirm(){let{t:e}=this._translator,t=this._pending,n=t===void 0?``:t.kind===`release_all`?e(`admin.confirm.release_all`):e(t.enabled?`admin.confirm.monitor_only_on`:`admin.confirm.monitor_only_off`),r=t===void 0?``:t.kind===`release_all`?e(`admin.action.release_all`):e(t.enabled?`admin.action.monitor_only_on`:`admin.action.monitor_only_off`);return k`<ls-admin-confirm
      .open=${t!==void 0}
      .title=${r}
      .body=${n}
      .confirmLabel=${e(`admin.action.confirm`)}
      .cancelLabel=${e(`admin.action.cancel`)}
      @ls-confirm=${()=>void this._confirmed()}
      @ls-cancel=${()=>void this._closeConfirm()}
    ></ls-admin-confirm>`}_tabs(){let{t:e}=this._translator,t=(e,t)=>k`<button
        type="button"
        role="tab"
        aria-selected=${this._tab===e?`true`:`false`}
        @click=${()=>this._tab=e}
      >
        ${t}
      </button>`;return k`<div class="ls-tabs" role="tablist">
      ${t(`overview`,e(`admin.tab.overview`))} ${t(`trace`,e(`admin.tab.trace`))}
    </div>`}_content(){let{t:e,lang:t}=this._translator,n=this._sites;if(n===void 0)return k`<ls-banner kind="info" .text=${e(`admin.sites_loading`)}></ls-banner>`;if(n.length===0)return k`<ls-banner kind="info" .text=${e(`admin.sites_empty`)}></ls-banner>`;let r=this._overview;return k`
      ${r===void 0?j:this._statusLine(r)}
      ${r===void 0?j:this._toolbar(r)} ${this._confirm()} ${this._tabs()}
      ${this._tab===`overview`?r===void 0?j:k`<ls-admin-overview
                .overview=${r}
                .now=${this._now}
                .t=${e}
                .lang=${t}
                @ls-admin-action=${e=>this._onAction(e)}
              ></ls-admin-overview>`:k`<ls-admin-trace .records=${this._records} .now=${this._now} .t=${e} .lang=${t}></ls-admin-trace>`}
    `}render(){if(this._hass===void 0)return j;let{t:e}=this._translator;if(this._hass.user?.is_admin===!1)return k`${this._header()}
        <div class="ls-body"><ls-banner kind="warning" .text=${e(`admin.not_admin`)}></ls-banner></div>`;try{return k`${this._header()}
        <div class="ls-body ls-container">${this._banners()} ${this._content()}</div>`}catch{return k`${this._header()}
        <div class="ls-body">
          <ls-banner kind="warning" .text=${e(`admin.banner.render_error`)}></ls-banner>
        </div>`}}});