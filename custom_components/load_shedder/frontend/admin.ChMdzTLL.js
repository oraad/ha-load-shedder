var e=globalThis,t=e.ShadowRoot&&(e.ShadyCSS===void 0||e.ShadyCSS.nativeShadow)&&`adoptedStyleSheets`in Document.prototype&&`replace`in CSSStyleSheet.prototype,n=Symbol(),r=new WeakMap,i=class{constructor(e,t,r){if(this._$cssResult$=!0,r!==n)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,n=this.t;if(t&&e===void 0){let t=n!==void 0&&n.length===1;t&&(e=r.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),t&&r.set(n,e))}return e}toString(){return this.cssText}},a=e=>new i(typeof e==`string`?e:e+``,void 0,n),o=(e,...t)=>new i(e.length===1?e[0]:t.reduce((t,n,r)=>t+(e=>{if(!0===e._$cssResult$)return e.cssText;if(typeof e==`number`)return e;throw Error(`Value passed to 'css' function must be a 'css' function result: `+e+`. Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.`)})(n)+e[r+1],e[0]),e,n),s=(n,r)=>{if(t)n.adoptedStyleSheets=r.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let t of r){let r=document.createElement(`style`),i=e.litNonce;i!==void 0&&r.setAttribute(`nonce`,i),r.textContent=t.cssText,n.appendChild(r)}},c=t?e=>e:e=>e instanceof CSSStyleSheet?(e=>{let t=``;for(let n of e.cssRules)t+=n.cssText;return a(t)})(e):e,{is:l,defineProperty:u,getOwnPropertyDescriptor:d,getOwnPropertyNames:f,getOwnPropertySymbols:p,getPrototypeOf:m}=Object,ee=globalThis,te=ee.trustedTypes,ne=te?te.emptyScript:``,re=ee.reactiveElementPolyfillSupport,ie=(e,t)=>e,ae={toAttribute(e,t){switch(t){case Boolean:e=e?ne:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e)}return e},fromAttribute(e,t){let n=e;switch(t){case Boolean:n=e!==null;break;case Number:n=e===null?null:Number(e);break;case Object:case Array:try{n=JSON.parse(e)}catch{n=null}}return n}},oe=(e,t)=>!l(e,t),se={attribute:!0,type:String,converter:ae,reflect:!1,useDefault:!1,hasChanged:oe};Symbol.metadata??=Symbol(`metadata`),ee.litPropertyMetadata??=new WeakMap;var h=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=se){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&u(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:i}=d(this.prototype,e)??{get(){return this[t]},set(e){this[t]=e}};return{get:r,set(t){let a=r?.call(this);i?.call(this,t),this.requestUpdate(e,a,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??se}static _$Ei(){if(this.hasOwnProperty(ie(`elementProperties`)))return;let e=m(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(ie(`finalized`)))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(ie(`properties`))){let e=this.properties,t=[...f(e),...p(e)];for(let n of t)this.createProperty(n,e[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[e,n]of t)this.elementProperties.set(e,n)}this._$Eh=new Map;for(let[e,t]of this.elementProperties){let n=this._$Eu(e,t);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let e of n)t.unshift(c(e))}else e!==void 0&&t.push(c(e));return t}static _$Eu(e,t){let n=t.attribute;return!1===n?void 0:typeof n==`string`?n:typeof e==`string`?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return s(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&!0===n.reflect){let i=(n.converter?.toAttribute===void 0?ae:n.converter).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(r):this.setAttribute(r,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let e=n.getPropertyOptions(r),i=typeof e.converter==`function`?{fromAttribute:e.converter}:e.converter?.fromAttribute===void 0?ae:e.converter;this._$Em=r;let a=i.fromAttribute(t,e.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(e,t,n,r=!1,i){if(e!==void 0){let a=this.constructor;if(!1===r&&(i=this[e]),n??=a.getPropertyOptions(e),!((n.hasChanged??oe)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,n))))return;this.C(e,t,n)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:i},a){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,a??t??this[e]),!0!==i||a!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),!0===r&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[e,t]of this._$Ep)this[e]=t;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[t,n]of e){let{wrapped:e}=n,r=this[t];!0!==e||this._$AL.has(t)||r===void 0||this.C(t,void 0,n,r)}}let e=!1,t=this._$AL;try{(e=this.shouldUpdate(t))?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(t){throw e=!1,this._$EM(),t}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(e){}firstUpdated(e){}};h.elementStyles=[],h.shadowRootOptions={mode:`open`},h[ie(`elementProperties`)]=new Map,h[ie(`finalized`)]=new Map,re?.({ReactiveElement:h}),(ee.reactiveElementVersions??=[]).push(`2.1.2`);var ce=globalThis,le=e=>e,ue=ce.trustedTypes,de=ue?ue.createPolicy(`lit-html`,{createHTML:e=>e}):void 0,et=`$lit$`,g=`lit$${Math.random().toFixed(9).slice(2)}$`,tt=`?`+g,nt=`<${tt}>`,_=document,rt=()=>_.createComment(``),it=e=>e===null||typeof e!=`object`&&typeof e!=`function`,at=Array.isArray,ot=e=>at(e)||typeof e?.[Symbol.iterator]==`function`,st=`[ 	
\f\r]`,ct=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,lt=/-->/g,ut=/>/g,v=RegExp(`>|${st}(?:([^\\s"'>=/]+)(${st}*=${st}*(?:[^ 	
\r"'\`<>=]|("|')|))|$)`,`g`),dt=/'/g,en=/"/g,tn=/^(?:script|style|textarea|title)$/i,y=(e=>(t,...n)=>({_$litType$:e,strings:t,values:n}))(1),b=Symbol.for(`lit-noChange`),x=Symbol.for(`lit-nothing`),nn=new WeakMap,S=_.createTreeWalker(_,129);function rn(e,t){if(!at(e)||!e.hasOwnProperty(`raw`))throw Error(`invalid template strings array`);return de===void 0?t:de.createHTML(t)}var an=(e,t)=>{let n=e.length-1,r=[],i,a=t===2?`<svg>`:t===3?`<math>`:``,o=ct;for(let t=0;t<n;t++){let n=e[t],s,c,l=-1,u=0;for(;u<n.length&&(o.lastIndex=u,(c=o.exec(n))!==null);)u=o.lastIndex,o===ct?c[1]===`!--`?o=lt:c[1]===void 0?c[2]===void 0?c[3]!==void 0&&(o=v):(tn.test(c[2])&&(i=RegExp(`</`+c[2],`g`)),o=v):o=ut:o===v?c[0]===`>`?(o=i??ct,l=-1):c[1]===void 0?l=-2:(l=o.lastIndex-c[2].length,s=c[1],o=c[3]===void 0?v:c[3]===`"`?en:dt):o===en||o===dt?o=v:o===lt||o===ut?o=ct:(o=v,i=void 0);let d=o===v&&e[t+1].startsWith(`/>`)?` `:``;a+=o===ct?n+nt:l>=0?(r.push(s),n.slice(0,l)+et+n.slice(l)+g+d):n+g+(l===-2?t:d)}return[rn(e,a+(e[n]||`<?>`)+(t===2?`</svg>`:t===3?`</math>`:``)),r]},on=class e{constructor({strings:t,_$litType$:n},r){let i;this.parts=[];let a=0,o=0,s=t.length-1,c=this.parts,[l,u]=an(t,n);if(this.el=e.createElement(l,r),S.currentNode=this.el.content,n===2||n===3){let e=this.el.content.firstChild;e.replaceWith(...e.childNodes)}for(;(i=S.nextNode())!==null&&c.length<s;){if(i.nodeType===1){if(i.hasAttributes())for(let e of i.getAttributeNames())if(e.endsWith(et)){let t=u[o++],n=i.getAttribute(e).split(g),r=/([.?@])?(.*)/.exec(t);c.push({type:1,index:a,name:r[2],strings:n,ctor:r[1]===`.`?un:r[1]===`?`?dn:r[1]===`@`?er:ln}),i.removeAttribute(e)}else e.startsWith(g)&&(c.push({type:6,index:a}),i.removeAttribute(e));if(tn.test(i.tagName)){let e=i.textContent.split(g),t=e.length-1;if(t>0){i.textContent=ue?ue.emptyScript:``;for(let n=0;n<t;n++)i.append(e[n],rt()),S.nextNode(),c.push({type:2,index:++a});i.append(e[t],rt())}}}else if(i.nodeType===8){if(i.data===tt)c.push({type:2,index:a});else{let e=-1;for(;(e=i.data.indexOf(g,e+1))!==-1;)c.push({type:7,index:a}),e+=g.length-1}}a++}}static createElement(e,t){let n=_.createElement(`template`);return n.innerHTML=e,n}};function C(e,t,n=e,r){if(t===b)return t;let i=r===void 0?n._$Cl:n._$Co?.[r],a=it(t)?void 0:t._$litDirective$;return i?.constructor!==a&&(i?._$AO?.(!1),a===void 0?i=void 0:(i=new a(e))._$AT(e,n,r),r===void 0?n._$Cl=i:(n._$Co??=[])[r]=i),i!==void 0&&(t=C(e,i._$AS(e,t.values),i,r)),t}var sn=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??_).importNode(t,!0);S.currentNode=r;let i=S.nextNode(),a=0,o=0,s=n[0];for(;s!==void 0;){if(a===s.index){let t;s.type===2?t=new cn(i,i.nextSibling,this,e):s.type===1?t=new s.ctor(i,s.name,s.strings,this,e):s.type===6&&(t=new tr(i,this,e)),this._$AV.push(t),s=n[++o]}a!==s?.index&&(i=S.nextNode(),a++)}return S.currentNode=_,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings===void 0?n._$AI(e[t]):(n._$AI(e,n,t),t+=n.strings.length-2)),t++}},cn=class e{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=x,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=C(this,e,t),it(e)?e===x||e==null||e===``?(this._$AH!==x&&this._$AR(),this._$AH=x):e!==this._$AH&&e!==b&&this._(e):e._$litType$===void 0?e.nodeType===void 0?ot(e)?this.k(e):this._(e):this.T(e):this.$(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==x&&it(this._$AH)?this._$AA.nextSibling.data=e:this.T(_.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n==`number`?this._$AC(e):(n.el===void 0&&(n.el=on.createElement(rn(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let e=new sn(r,this),n=e.u(this.options);e.p(t),this.T(n),this._$AH=e}}_$AC(e){let t=nn.get(e.strings);return t===void 0&&nn.set(e.strings,t=new on(e)),t}k(t){at(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,i=0;for(let a of t)i===n.length?n.push(r=new e(this.O(rt()),this.O(rt()),this,this.options)):r=n[i],r._$AI(a),i++;i<n.length&&(this._$AR(r&&r._$AB.nextSibling,i),n.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let t=le(e).nextSibling;le(e).remove(),e=t}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},ln=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,i){this.type=1,this._$AH=x,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=i,n.length>2||n[0]!==``||n[1]!==``?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=x}_$AI(e,t=this,n,r){let i=this.strings,a=!1;if(i===void 0)e=C(this,e,t,0),(a=!it(e)||e!==this._$AH&&e!==b)&&(this._$AH=e);else{let r=e,o,s;for(e=i[0],o=0;o<i.length-1;o++)(s=C(this,r[n+o],t,o))===b&&(s=this._$AH[o]),a||=!it(s)||s!==this._$AH[o],s===x?e=x:e!==x&&(e+=(s??``)+i[o+1]),this._$AH[o]=s}a&&!r&&this.j(e)}j(e){e===x?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??``)}},un=class extends ln{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===x?void 0:e}},dn=class extends ln{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==x)}},er=class extends ln{constructor(e,t,n,r,i){super(e,t,n,r,i),this.type=5}_$AI(e,t=this){if((e=C(this,e,t,0)??x)===b)return;let n=this._$AH,r=e===x&&n!==x||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==x&&(n===x||r);r&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH==`function`?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},tr=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){C(this,e)}},nr={M:et,P:g,A:tt,C:1,L:an,R:sn,D:ot,V:C,I:cn,H:ln,N:dn,U:er,B:un,F:tr};(0,ce.litHtmlPolyfillSupport)?.(on,cn),(ce.litHtmlVersions??=[]).push(`3.3.3`);var rr=(e,t,n)=>{let r=n?.renderBefore??t,i=r._$litPart$;if(i===void 0){let e=n?.renderBefore??null;r._$litPart$=i=new cn(t.insertBefore(rt(),e),e,void 0,n??{})}return i._$AI(e),i},ir=globalThis,w=class extends h{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=rr(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return b}};w._$litElement$=!0,w.finalized=!0,ir.litElementHydrateSupport?.({LitElement:w}),(0,ir.litElementPolyfillSupport)?.({LitElement:w}),(ir.litElementVersions??=[]).push(`4.2.2`);var ar={"power-plug":`🔌`,"power-plug-off":`⊘`,battery:`🔋`,"transmission-tower":`⌁`,flash:`⚡️`,"solar-power":`☀️`,"generator-stationary":`⚙️`,"clock-outline":`🕒`,lock:`🔒`,"help-circle":`❓`,"alert-circle-outline":`⚠️`,"information-outline":`ℹ️`,pause:`⏸️`,play:`▶️`,"check-circle":`✔️`,"close-circle":`✖️`},or=`•`;function T(e){return customElements.get(`ha-icon`)===void 0?y`<span class="ls-icon" aria-hidden="true">${ar[e.replace(/^mdi:/,``)]??or}</span>`:y`<ha-icon class="ls-icon" icon=${e.trim()===``?`mdi:help-circle`:e} aria-hidden="true"></ha-icon>`}function sr(e){window.history.pushState(null,``,e),window.dispatchEvent(new CustomEvent(`location-changed`,{detail:{replace:!1}}))}var cr=o`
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
`;function E(e,t,n){e.dispatchEvent(new CustomEvent(t,{detail:n,bubbles:!0,composed:!0}))}function D(e,t){customElements.get(e)||customElements.define(e,t)}D(`ls-banner`,class extends w{static{this.properties={kind:{type:String},text:{type:String},actionLabel:{type:String}}}static{this.styles=cr}constructor(){super(),this.kind=`info`,this.text=``,this.actionLabel=``}render(){return this.text===``?x:y`<div class="ls-banner" role="status">
      ${T(this.kind===`warning`?`mdi:alert-circle-outline`:`mdi:information-outline`)}<span class="ls-grow">${this.text}</span>${this.actionLabel===``?x:y`<button type="button" @click=${()=>E(this,`ls-banner-action`,void 0)}>
              ${this.actionLabel}
            </button>`}
    </div>`}});var lr={en:{"common.not_set_up":`Load Shedder is not set up`,"common.site_missing":`The selected site was not found`,"common.several_sites":`Several sites found. Showing the first; choose one in the card settings.`,"common.showing_site":`Showing {name}.`,"common.unavailable":`Unavailable`,"common.error":`The action failed: {message}`,"common.error_generic":`The action failed`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Supply`,"supply.runtime":`about {hours} left`,"supply.runtime_none":`less than a minute left`,"supply.monitor_only":`Monitor only: nothing is switched`,"state.on":`On`,"state.shed":`Shed`,"state.restoring":`Restoring`,"state.override":`Override`,"state.locked_out":`Locked out`,"state.unmanaged":`Unmanaged`,"state.undetermined":`Undetermined`,"state.unavailable":`Unavailable`,"load.back":`Back {eta}`,"load.override_until":`Override until {time}`,"load.override":`Override`,"load.turn_on_now":`Turn on now`,"load.turn_on_now_named":`Turn on now · {duration}, {name}`,"load.keep_on_longer":`Or keep on longer`,"load.requested":`Requested…`,"load.may_shed_again":`May be switched off again if the supply is overloaded.`,"load.override_unavailable":`Override unavailable`,"override.automatic":`Automatic`,"override.keep_on":`Keep on {duration}`,"override.keep_off":`Keep off`,"pause.title":`Pause shedding`,"pause.for":`Pause {duration}`,"pause.resume":`Resume`,"pause.active":`Shedding is paused`,"generator.title":`Generator`,"generator.start":`Start generator`,"generator.stop":`Stop generator`,"generator.state.idle":`Idle`,"generator.state.start_requested":`Start requested`,"generator.state.starting":`Starting`,"generator.state.running":`Running`,"generator.state.cooldown":`Cooling down`,"generator.state.failed":`Failed`,"generator.state.unavailable":`Unavailable`,"tier.heading":`Tier: {name}`,"tier.none":`No tier`,"loads.title":`Loads`,"loads.empty":`No loads to show`,"recent.title":`Recent actions`,"recent.empty":`No recent actions`,"recent.unavailable":`Recent actions are not available yet`,"banner.connection_lost":`Connection lost`,"banner.reload_needed":`The integration was updated. Reload this page.`,"banner.reload":`Reload`,"panel.site":`Site`,"panel.admin":`Admin`,"panel.menu":`Menu`,"panel.connecting":`Connecting to live updates…`,"card.site":`Site`,"card.title":`Title`,"card.show_generators":`Show generators`,"card.show_pause":`Show pause control`,"admin.tab.overview":`Overview`,"admin.tab.trace":`Trace`,"admin.site":`Site`,"admin.sites_empty":`No sites are set up`,"admin.not_admin":`This panel is for administrators only`,"admin.title":`Load Shedder administration`,"admin.check.supply":`Supply`,"admin.check.tier":`Tier`,"admin.check.guard":`Overload guard`,"admin.check.restore":`Restore`,"admin.check.lockout":`Lockout`,"admin.check.override":`Override`,"admin.check.release":`Release`,"admin.check.monitor_only":`Monitor only`,"admin.result.ok":`OK`,"admin.result.blocks":`Blocks`,"admin.result.info":`Note`,"admin.why.title":`Why now`,"admin.why.eta":`Expected {time}`,"admin.source.title":`Sources`,"admin.source.available":`Available`,"admin.source.connected":`Connected`,"admin.source.starting":`Starting`,"admin.source.flow":`Flow`,"admin.source.headroom":`Headroom`,"admin.source.update_interval":`Update interval`,"admin.source.yes":`Yes`,"admin.source.no":`No`,"admin.source.unknown":`Unknown`,"admin.action.release_all":`Release all`,"admin.action.cancel_release":`Cancel release`,"admin.action.monitor_only_on":`Monitor only on`,"admin.action.monitor_only_off":`Monitor only off`,"admin.action.clear_lockout":`Clear lockout`,"admin.action.clear_failed_start":`Clear failed start`,"admin.action.export":`Export`,"admin.action.confirm":`Confirm`,"admin.action.cancel":`Cancel`,"admin.confirm.release_all":`Release all shed loads? They are restored one after another, and the supply may become overloaded.`,"admin.confirm.monitor_only_on":`Turn monitor only on? Nothing is switched until you turn it off.`,"admin.confirm.monitor_only_off":`Turn monitor only off? Loads are switched again.`,"admin.banner.removed":`This site was removed. Choose another site.`,"admin.banner.site_not_loaded":`The requested site is not loaded. Showing the first site instead.`,"admin.banner.render_error":`This view could not be drawn. Use the load_shedder.* actions in Developer tools instead.`,"admin.empty.loads":`No loads`,"admin.empty.sources":`No sources`,"admin.empty.tiers":`No tiers`,"admin.empty.checks":`No checks`,"admin.empty.trace":`No decisions recorded yet`,"admin.trace.title":`Decision trace`,"admin.trace.filter":`Filter`,"admin.trace.filter.all":`All`,"admin.trace.filter.applied":`Applied`,"admin.trace.filter.would":`Would apply`,"admin.trace.filter.refused":`Refused`,"admin.trace.filter.failed":`Failed`,"admin.export.title":`Export configuration`,"admin.export.failed":`The export failed: {message}`,"admin.supply.candidates":`Candidates: {names}`,"admin.supply.evidence":`Evidence: {text}`,"admin.source.interval_value":`{n} s`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.cap":`Active limit: {value} W`,"admin.source.over_target":`Over target`,"admin.source.over_cap":`Over active limit`,"admin.battery.line":`Battery {soc} %`,"admin.battery.runtime":`Battery runtime {hours} h`,"admin.tier.allowed":`Allowed`,"admin.tier.shed":`Shed`,"admin.tier.level":`Level {level}`,"admin.load.tier_missing":`Tier missing`,"admin.load.why_toggle":`Why now: {name}`,"admin.trace.filter_target":`Target`,"admin.trace.filter_outcome":`Outcome`,"admin.trace.target_removed":`Removed target`,"admin.trace.show_forget":`Show internal entries`,"admin.trace.action.shed":`Shed`,"admin.trace.action.restore":`Restore`,"admin.trace.action.gen_start":`Start generator`,"admin.trace.action.gen_stop":`Stop generator`,"admin.trace.action.forget":`Forget`,"admin.source.binding_w":`Limited by power`,"admin.source.binding_a":`Limited by current`,"admin.status.overload":`Overload`,"admin.status.no_overload":`No overload`,"admin.status.shed_level":`Shed level {level}`,"admin.status.paused_until":`Paused until {time}`,"admin.status.release_active":`Release in progress`,"admin.banner.monitor_only":`Monitor only is on. Nothing is switched.`,"admin.release.none_shed":`No load is shed`,"admin.toolbar.monitor_only":`Monitor only`,"admin.toolbar.on":`On`,"admin.toolbar.off":`Off`,"admin.confirm.title":`Please confirm`,"admin.sites_loading":`Loading sites…`,"admin.field.default":`(default)`,"admin.field.not_a_number":`Enter a number.`,"admin.field.remove_value":`Remove {value}`,"admin.field.add_value":`Add`,"admin.field.none":`Not set`,"admin.field.on":`On`,"admin.field.off":`Off`,"admin.picker.search":`Search by name or entity ID`,"admin.picker.no_match":`No matching entity.`,"admin.picker.narrow":`Type to narrow the list`,"admin.picker.used_by":`Used by {name}`,"admin.picker.missing":`Missing`,"admin.picker.remove":`Remove {name}`,"admin.live.unavailable":`Unavailable`,"admin.error.action_required":`Choose what to do when this load is shed.`,"admin.error.allowed_sources_required":`Choose at least one source.`,"admin.error.band_hysteresis":`Restore above must be higher than shed below.`,"admin.error.band_incomplete":`Enter both values or neither.`,"admin.error.battery_exists":`The site already has a battery.`,"admin.error.battery_level_required":`Choose either a state-of-charge sensor or a voltage sensor.`,"admin.error.cap_required":`Enter a maximum current or a maximum power.`,"admin.error.entity_in_use":`Another load already manages this entity.`,"admin.error.evidence_required":`Choose at least one sensor that shows whether power is there: a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.hold_needs_switch":`Hold mode needs a switch or toggle helper output. Choose one, or switch to pulse.`,"admin.error.house_load_entity_required":`Choose the house load sensor.`,"admin.error.invalid_duration":`Enter whole minutes greater than 0.`,"admin.error.invalid_format":`This value is not valid.`,"admin.error.invalid_position_map":`Map each state to one of the members.`,"admin.error.invalid_state_map":`Use only connected, running, starting or off as values, in a list of state: value pairs.`,"admin.error.level_in_use":`Another tier already has this level.`,"admin.error.member_in_other_group":`A source can be in only one group.`,"admin.error.members_required":`Choose at least two sources.`,"admin.error.min_v_above_nominal":`The lowest voltage must not be above the nominal voltage.`,"admin.error.name_required":`Enter a name.`,"admin.error.out_of_range":`Outside the allowed range.`,"admin.error.preferred_required":`Choose the preferred source from the members.`,"admin.error.preset_needs_percent":`Presets are in percent. Enter the voltages yourself for a battery measured in volts.`,"admin.error.rated_required":`Enter the rated power, above 0 W.`,"admin.error.role_taken":`This sensor does the same job as another chosen sensor. Choose one sensor for each job.`,"admin.error.sensor_unusable":`This sensor cannot be used here. Choose a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.threshold_required":`A voltage sensor needs a threshold.`,"admin.error.tier_missing":`This tier no longer exists.`,"admin.error.tolerant_incomplete":`A tolerant cap needs both the allowed overload and how long it is allowed.`,"admin.error.value_required":`Choose a value.`,"admin.error.unknown":`Problem: {code}`,"admin.settings.advanced":`Advanced`,"admin.settings.topic.options.general":`General`,"admin.settings.topic.options.house_load":`House load`,"admin.settings.topic.options.advanced":`Timing`,"admin.settings.topic.tier.tier":`Tier`,"admin.settings.topic.tier.advanced":`Battery band and rules`,"admin.settings.topic.load.target":`Target`,"admin.settings.topic.load.action":`Shed action`,"admin.settings.topic.load.power":`Power`,"admin.settings.topic.load.advanced":`Tuning`,"admin.field.options.margin_w":`Safety margin`,"admin.field.options.nominal_v":`Nominal voltage`,"admin.field.options.battery_floor_pct":`Battery floor`,"admin.field.options.notify_targets":`Notify`,"admin.field.options.override_durations_min":`Override durations`,"admin.field.options.pause_durations_min":`Pause durations`,"admin.field.options.house_load.mode":`Source`,"admin.field.options.house_load.entity_id":`House load sensor`,"admin.field.options.restore_gap_s":`Restore gap`,"admin.field.options.settle_s":`Settle time`,"admin.field.options.slow_sensor_warn_s":`Slow sensor warning`,"admin.field.options.notify_rate_limit_s":`Notification rate limit`,"admin.field.tier.name":`Name`,"admin.field.tier.level":`Level`,"admin.field.tier.allowed_sources":`Allowed sources`,"admin.field.tier.preset":`Preset`,"admin.field.tier.shed_below":`Shed below`,"admin.field.tier.restore_above":`Restore above`,"admin.field.tier.band_applies_on":`Apply the band on`,"admin.field.tier.permission_entity":`Permission`,"admin.field.tier.surplus_min_w":`Minimum surplus`,"admin.field.tier.stale_policy":`When readings go stale`,"admin.field.load.name":`Name`,"admin.field.load.entity_id":`Target entity`,"admin.field.load.tier_id":`Tier`,"admin.field.load.order":`Order`,"admin.field.load.action":`Action`,"admin.field.load.power_entity":`Power sensor`,"admin.field.load.current_entity":`Current sensor`,"admin.field.load.rated_w":`Rated power`,"admin.field.load.surge_factor":`Surge factor`,"admin.field.load.min_on_s":`Minimum on time`,"admin.field.load.min_off_s":`Minimum off time`,"admin.field.load.related_entities":`Related entities`,"admin.field.load.override_allowed":`Allow manual override`,"admin.field.choice.house_load_mode.none":`Not used`,"admin.field.choice.house_load_mode.measured":`Measured by a sensor`,"admin.field.choice.house_load_mode.derived":`Derived from the supply`,"admin.field.choice.house_load_mode.sum_of_loads":`Sum of the managed loads`,"admin.field.choice.stale_policy.hold":`Hold the loads as they are`,"admin.field.choice.stale_policy.shed":`Shed the loads`,"admin.field.choice.tier_preset.none":`No preset`,"admin.field.choice.tier_preset.conservative":`Conservative (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Balanced (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Aggressive (45 / 60)`,"admin.field.choice.tier_preset.custom":`Custom`,"admin.field.choice.shed_action.turn_off":`Turn off`,"admin.field.choice.shed_action.set_hvac_mode":`Set the HVAC mode`,"admin.field.choice.shed_action.set_preset":`Set the preset`,"admin.field.choice.shed_action.set_temperature":`Set the temperature`,"admin.field.choice.shed_action.set_operation_mode":`Set the operation mode`,"admin.field.choice.shed_action.set_water_temperature":`Set the water temperature`,"admin.field.choice.shed_action.set_number":`Set the number`,"admin.field.choice.shed_action.set_option":`Select an option`,"admin.settings.allow_battery_hint":`A band only counts while this tier may run on the battery, and the battery is not allowed yet.`,"admin.settings.allow_battery":`Allow battery`,"admin.settings.action_value":`Value`,"admin.tab.settings":`Settings`,"admin.settings.section.options":`Site options`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Input groups`,"admin.settings.section.tiers":`Tiers`,"admin.settings.section.loads":`Loads`,"admin.settings.add_tier":`+ Add tier`,"admin.settings.add_load":`+ Add load`,"admin.settings.changed":`changed`,"admin.settings.problem":`{count} problem`,"admin.settings.problems":`{count} problems`,"admin.settings.will_be_removed":`will be removed`,"admin.settings.undo":`Undo`,"admin.settings.remove":`Remove`,"admin.settings.revert":`Revert this item`,"admin.settings.open_in_ha":`Open in Home Assistant`,"admin.settings.move_up":`Move {name} up`,"admin.settings.move_down":`Move {name} down`,"admin.settings.drag":`Drag to reorder`,"admin.settings.moved":`{name} moved to position {position}`,"admin.settings.remove_tier_title":`Remove tier {name}? It still has loads.`,"admin.settings.move_loads_to":`Move its loads to`,"admin.settings.remove_loads_too":`Remove them too`,"admin.settings.action_reset":`The target changed, so the shed action was reset.`,"admin.settings.read_only_note":`Sources and input groups are edited in Home Assistant for now`,"admin.settings.row_menu":`More actions`,"admin.settings.new_tier":`New tier`,"admin.settings.new_load":`New load`,"admin.settings.sensors":`Sensors: {count}`,"admin.settings.members":`Members: {count}`,"admin.settings.suggest_failed":`Could not look up this target. Pick it again once the entity exists.`,"admin.settings.changes_region":`Unsaved changes`,"admin.settings.count":`{count} changes`,"admin.settings.count_one":`1 change`,"admin.settings.problem_count":`{count} problems`,"admin.settings.problem_count_one":`1 problem`,"admin.settings.show":`Show`,"admin.settings.discard":`Discard`,"admin.settings.save":`Save`,"admin.settings.saving":`Saving…`,"admin.settings.conflict":`This site was changed somewhere else, so your edits cannot be saved on top of it. Affected:`,"admin.settings.reload":`Reload`,"admin.settings.keep_editing":`Keep my edits for now`,"admin.settings.discard_confirm":`Discard all your unsaved changes?`,"admin.settings.leave_confirm":`Your unsaved changes stay in this browser tab. Leave this page?`,"admin.settings.remove_warning":`Removing deletes the devices, entities and history of these items:`,"admin.settings.earlier_problems":`This site has problems saved earlier. Fix them to save.`,"admin.settings.restore":`You have unsaved changes from earlier in this browser tab.`,"admin.settings.restore_action":`Restore`,"admin.settings.restore_stale":`Your earlier unsaved changes no longer fit this site and were dropped.`,"admin.settings.save_failed":`Saving failed; nothing was changed`,"admin.settings.not_back":`The site has not come back after saving (state: {state}). Check it in Home Assistant.`,"admin.settings.not_loaded":`This site is not loaded right now. Your changes are kept.`,"admin.settings.load_failed":`The site could not be read. Trying again…`,"admin.settings.reloading":`Saved. Reloading the site…`,"admin.settings.loading":`Loading the site…`,"admin.settings.entry_state.loaded":`Loaded`,"admin.settings.entry_state.setup_in_progress":`Setting up`,"admin.settings.entry_state.setup_error":`Setup failed`,"admin.settings.entry_state.setup_retry":`Waiting to retry setup`,"admin.settings.entry_state.not_loaded":`Not loaded`,"admin.settings.entry_state.failed_unload":`Unload failed`,"admin.settings.entry_state.migration_error":`Migration failed`,"admin.settings.entry_state.unload_in_progress":`Unloading`},ar:{"common.not_set_up":`Load Shedder غير مُعدّ`,"common.site_missing":`لم يُعثر على الموقع المحدد`,"common.several_sites":`يوجد أكثر من موقع. يُعرض الأول؛ اختر موقعًا من إعدادات البطاقة.`,"common.showing_site":`المعروض: {name}.`,"common.unavailable":`غير متاح`,"common.error":`فشل الإجراء: {message}`,"common.error_generic":`فشل الإجراء`,"duration.min":`{n} د`,"duration.hour":`{n} س`,"duration.hour_min":`{h} س {m} د`,"supply.title":`التغذية`,"supply.runtime":`يتبقى نحو {hours}`,"supply.runtime_none":`يتبقى أقل من دقيقة`,"supply.monitor_only":`المراقبة فقط: لا يتم فصل أي حمل`,"state.on":`يعمل`,"state.shed":`مفصول`,"state.restoring":`تتم إعادة الوصل`,"state.override":`تجاوز`,"state.locked_out":`مقفل`,"state.unmanaged":`غير مُدار`,"state.undetermined":`غير محدد`,"state.unavailable":`غير متاح`,"load.back":`يعود {eta}`,"load.override_until":`التجاوز حتى {time}`,"load.override":`تجاوز`,"load.turn_on_now":`تشغيل الآن`,"load.turn_on_now_named":`تشغيل الآن · {duration}، {name}`,"load.keep_on_longer":`أو إبقاؤه مشغّلًا لمدة أطول`,"load.requested":`تم الطلب…`,"load.may_shed_again":`قد يُفصل مجددًا عند زيادة الحمل على مصدر التغذية.`,"load.override_unavailable":`التجاوز غير متاح`,"override.automatic":`تلقائي`,"override.keep_on":`إبقاؤه مشغّلًا {duration}`,"override.keep_off":`إبقاؤه متوقفًا`,"pause.title":`إيقاف الفصل مؤقتًا`,"pause.for":`إيقاف مؤقت {duration}`,"pause.resume":`استئناف الفصل`,"pause.active":`الفصل متوقف مؤقتًا`,"generator.title":`المولّد`,"generator.start":`تشغيل المولّد`,"generator.stop":`إيقاف المولّد`,"generator.state.idle":`خامل`,"generator.state.start_requested":`طُلب التشغيل`,"generator.state.starting":`جارٍ بدء التشغيل`,"generator.state.running":`قيد التشغيل`,"generator.state.cooldown":`قيد التبريد`,"generator.state.failed":`فشل`,"generator.state.unavailable":`غير متاح`,"tier.heading":`مستوى الأولوية: {name}`,"tier.none":`بلا مستوى`,"loads.title":`الأحمال`,"loads.empty":`لا توجد أحمال للعرض`,"recent.title":`الإجراءات الأخيرة`,"recent.empty":`لا توجد إجراءات حديثة`,"recent.unavailable":`الإجراءات الأخيرة غير متاحة بعد`,"banner.connection_lost":`انقطع الاتصال`,"banner.reload_needed":`تم تحديث التكامل. أعد تحميل هذه الصفحة.`,"banner.reload":`إعادة التحميل`,"panel.site":`الموقع`,"panel.admin":`لوحة الإدارة`,"panel.menu":`القائمة`,"panel.connecting":`جارٍ الاتصال بالتحديثات الحية…`,"card.site":`الموقع`,"card.title":`العنوان`,"card.show_generators":`إظهار المولّدات`,"card.show_pause":`إظهار التحكم بالإيقاف المؤقت`,"admin.tab.overview":`نظرة عامة`,"admin.tab.trace":`سجل القرارات`,"admin.site":`الموقع`,"admin.sites_empty":`لا توجد مواقع مُعدّة`,"admin.not_admin":`هذه اللوحة للمشرفين فقط`,"admin.title":`إدارة Load Shedder`,"admin.check.supply":`التغذية`,"admin.check.tier":`مستوى الأولوية`,"admin.check.guard":`حماية الحمل الزائد`,"admin.check.restore":`إعادة الوصل`,"admin.check.lockout":`القفل`,"admin.check.override":`التجاوز`,"admin.check.release":`رفع الفصل`,"admin.check.monitor_only":`المراقبة فقط`,"admin.result.ok":`سليم`,"admin.result.blocks":`يمنع`,"admin.result.info":`ملاحظة`,"admin.why.title":`لماذا الآن`,"admin.why.eta":`متوقع {time}`,"admin.source.title":`المصادر`,"admin.source.available":`متاح`,"admin.source.connected":`متصل`,"admin.source.starting":`جارٍ بدء التشغيل`,"admin.source.flow":`التدفق`,"admin.source.headroom":`القدرة المتاحة`,"admin.source.update_interval":`الفاصل بين التحديثات`,"admin.source.yes":`نعم`,"admin.source.no":`لا`,"admin.source.unknown":`غير معروف`,"admin.action.release_all":`رفع الفصل عن الكل`,"admin.action.cancel_release":`إلغاء رفع الفصل`,"admin.action.monitor_only_on":`تشغيل وضع المراقبة فقط`,"admin.action.monitor_only_off":`إيقاف وضع المراقبة فقط`,"admin.action.clear_lockout":`مسح القفل`,"admin.action.clear_failed_start":`مسح فشل التشغيل`,"admin.action.export":`تصدير`,"admin.action.confirm":`تأكيد`,"admin.action.cancel":`إلغاء`,"admin.confirm.release_all":`رفع الفصل عن كل الأحمال المفصولة؟ تتم إعادة وصلها تباعًا، وقد يحدث حمل زائد على التغذية.`,"admin.confirm.monitor_only_on":`تشغيل وضع المراقبة فقط؟ لن يُفصل أي حمل أو يُوصل حتى تُوقفه.`,"admin.confirm.monitor_only_off":`إيقاف وضع المراقبة فقط؟ ستُفصل الأحمال وتُوصل من جديد.`,"admin.banner.removed":`أُزيل هذا الموقع. اختر موقعًا آخر.`,"admin.banner.site_not_loaded":`الموقع المطلوب غير محمّل. يُعرض الموقع الأول بدلًا منه.`,"admin.banner.render_error":`تعذّر عرض هذه الواجهة. استخدم إجراءات load_shedder.* في أدوات المطور بدلًا منها.`,"admin.empty.loads":`لا توجد أحمال`,"admin.empty.sources":`لا توجد مصادر`,"admin.empty.tiers":`لا توجد مستويات أولوية`,"admin.empty.checks":`لا توجد فحوصات`,"admin.empty.trace":`لم تُسجَّل قرارات بعد`,"admin.trace.title":`سجل القرارات`,"admin.trace.filter":`تصفية`,"admin.trace.filter.all":`الكل`,"admin.trace.filter.applied":`منفَّذ`,"admin.trace.filter.would":`كان سيُنفَّذ`,"admin.trace.filter.refused":`مرفوض`,"admin.trace.filter.failed":`فشل`,"admin.export.title":`تصدير الإعدادات`,"admin.export.failed":`فشل التصدير: {message}`,"admin.supply.candidates":`المصادر المرشحة: {names}`,"admin.supply.evidence":`الدلائل: {text}`,"admin.source.interval_value":`{n} ث`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.cap":`الحد الفعّال: {value} W`,"admin.source.over_target":`فوق الهدف`,"admin.source.over_cap":`فوق الحد الفعّال`,"admin.battery.line":`البطارية {soc} %`,"admin.battery.runtime":`مدة عمل البطارية {hours} س`,"admin.tier.allowed":`مسموح`,"admin.tier.shed":`مفصول`,"admin.tier.level":`الرتبة {level}`,"admin.load.tier_missing":`مستوى الأولوية مفقود`,"admin.load.why_toggle":`لماذا الآن: {name}`,"admin.trace.filter_target":`الهدف`,"admin.trace.filter_outcome":`النتيجة`,"admin.trace.target_removed":`هدف محذوف`,"admin.trace.show_forget":`عرض الإدخالات الداخلية`,"admin.trace.action.shed":`فصل`,"admin.trace.action.restore":`إعادة الوصل`,"admin.trace.action.gen_start":`تشغيل المولّد`,"admin.trace.action.gen_stop":`إيقاف المولّد`,"admin.trace.action.forget":`نسيان`,"admin.source.binding_w":`مقيَّد بالقدرة`,"admin.source.binding_a":`مقيَّد بالتيار`,"admin.status.overload":`حمل زائد`,"admin.status.no_overload":`لا يوجد حمل زائد`,"admin.status.shed_level":`مستوى الفصل {level}`,"admin.status.paused_until":`متوقف مؤقتًا حتى {time}`,"admin.status.release_active":`رفع الفصل جارٍ`,"admin.banner.monitor_only":`وضع المراقبة فقط مفعّل. لن يُفصل أي حمل أو يُوصل.`,"admin.release.none_shed":`لا يوجد حمل مفصول`,"admin.toolbar.monitor_only":`المراقبة فقط`,"admin.toolbar.on":`مفعّل`,"admin.toolbar.off":`معطّل`,"admin.confirm.title":`تأكيد`,"admin.sites_loading":`جارٍ تحميل المواقع…`,"admin.field.default":`(افتراضي)`,"admin.field.not_a_number":`أدخل رقمًا.`,"admin.field.remove_value":`إزالة {value}`,"admin.field.add_value":`إضافة`,"admin.field.none":`غير محدد`,"admin.field.on":`مفعّل`,"admin.field.off":`معطّل`,"admin.picker.search":`ابحث بالاسم أو معرّف الكيان`,"admin.picker.no_match":`لا يوجد كيان مطابق.`,"admin.picker.narrow":`اكتب لتضييق القائمة`,"admin.picker.used_by":`مستخدم في {name}`,"admin.picker.missing":`مفقود`,"admin.picker.remove":`إزالة {name}`,"admin.live.unavailable":`غير متاح`,"admin.error.action_required":`اختر ما يُفعل عند فصل هذا الحمل.`,"admin.error.allowed_sources_required":`اختر مصدرًا واحدًا على الأقل.`,"admin.error.band_hysteresis":`يجب أن تكون قيمة "إعادة الوصل فوق" أعلى من قيمة "الفصل تحت".`,"admin.error.band_incomplete":`أدخل القيمتين معًا أو اتركهما فارغتين.`,"admin.error.battery_exists":`للموقع بطارية بالفعل.`,"admin.error.battery_level_required":`اختر مستشعر حالة الشحن أو مستشعر الجهد.`,"admin.error.cap_required":`أدخل أقصى تيار أو أقصى قدرة.`,"admin.error.entity_in_use":`حمل آخر يدير هذا الكيان بالفعل.`,"admin.error.evidence_required":`اختر مستشعرًا واحدًا على الأقل يدل على وجود الكهرباء: مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.hold_needs_switch":`الوضع المستمر يحتاج إلى مخرج من نوع مفتاح أو مدخل بوليني. اختر واحدًا منهما أو انتقل إلى وضع النبضة.`,"admin.error.house_load_entity_required":`اختر مستشعر حمل المنزل.`,"admin.error.invalid_duration":`أدخل عدد دقائق صحيحًا أكبر من 0.`,"admin.error.invalid_format":`هذه القيمة غير صالحة.`,"admin.error.invalid_position_map":`اربط كل حالة بأحد الأعضاء.`,"admin.error.invalid_state_map":`استخدم القيم connected أو running أو starting أو off فقط، في قائمة أزواج بالشكل حالة: قيمة.`,"admin.error.level_in_use":`لمستوى أولوية آخر هذه الرتبة بالفعل.`,"admin.error.member_in_other_group":`يمكن أن يكون المصدر في مجموعة واحدة فقط.`,"admin.error.members_required":`اختر مصدرين على الأقل.`,"admin.error.min_v_above_nominal":`يجب ألا يزيد أدنى جهد على الجهد الاسمي.`,"admin.error.name_required":`أدخل اسمًا.`,"admin.error.out_of_range":`خارج النطاق المسموح.`,"admin.error.preferred_required":`اختر المصدر المفضّل من بين الأعضاء.`,"admin.error.preset_needs_percent":`قيم الضبط المسبق بالنسبة المئوية. أدخل قيم الجهد بنفسك إذا كانت البطارية تُقاس بالفولت.`,"admin.error.rated_required":`أدخل القدرة المقنّنة، أعلى من 0 W.`,"admin.error.role_taken":`هذا المستشعر يؤدي الوظيفة نفسها التي يؤديها مستشعر آخر مختار. اختر مستشعرًا واحدًا لكل وظيفة.`,"admin.error.sensor_unusable":`لا يمكن استخدام هذا المستشعر هنا. اختر مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.threshold_required":`مستشعر الجهد يحتاج إلى عتبة.`,"admin.error.tier_missing":`مستوى الأولوية هذا لم يعد موجودًا.`,"admin.error.tolerant_incomplete":`الحد المتسامح يحتاج إلى الحمل الزائد المسموح ومدة السماح به معًا.`,"admin.error.value_required":`اختر قيمة.`,"admin.error.unknown":`مشكلة: {code}`,"admin.settings.advanced":`متقدم`,"admin.settings.topic.options.general":`عام`,"admin.settings.topic.options.house_load":`حمل المنزل`,"admin.settings.topic.options.advanced":`التوقيت`,"admin.settings.topic.tier.tier":`مستوى الأولوية`,"admin.settings.topic.tier.advanced":`نطاق البطارية والقواعد`,"admin.settings.topic.load.target":`الهدف`,"admin.settings.topic.load.action":`إجراء الفصل`,"admin.settings.topic.load.power":`القدرة`,"admin.settings.topic.load.advanced":`الضبط`,"admin.field.options.margin_w":`هامش الأمان`,"admin.field.options.nominal_v":`الجهد الاسمي`,"admin.field.options.battery_floor_pct":`الحد الأدنى للبطارية`,"admin.field.options.notify_targets":`خدمات الإشعار`,"admin.field.options.override_durations_min":`مدد التجاوز`,"admin.field.options.pause_durations_min":`مدد الإيقاف المؤقت`,"admin.field.options.house_load.mode":`المصدر`,"admin.field.options.house_load.entity_id":`مستشعر حمل المنزل`,"admin.field.options.restore_gap_s":`الفاصل بين عمليات إعادة الوصل`,"admin.field.options.settle_s":`مدة الاستقرار`,"admin.field.options.slow_sensor_warn_s":`تحذير المستشعر البطيء`,"admin.field.options.notify_rate_limit_s":`حد معدل الإشعارات`,"admin.field.tier.name":`الاسم`,"admin.field.tier.level":`الرتبة`,"admin.field.tier.allowed_sources":`المصادر المسموحة`,"admin.field.tier.preset":`الضبط المسبق`,"admin.field.tier.shed_below":`الفصل تحت`,"admin.field.tier.restore_above":`إعادة الوصل فوق`,"admin.field.tier.band_applies_on":`تطبيق النطاق على`,"admin.field.tier.permission_entity":`الإذن`,"admin.field.tier.surplus_min_w":`أدنى فائض`,"admin.field.tier.stale_policy":`عندما تصبح القراءات قديمة`,"admin.field.load.name":`الاسم`,"admin.field.load.entity_id":`الكيان المستهدف`,"admin.field.load.tier_id":`مستوى الأولوية`,"admin.field.load.order":`الترتيب`,"admin.field.load.action":`الإجراء`,"admin.field.load.power_entity":`مستشعر القدرة`,"admin.field.load.current_entity":`مستشعر التيار`,"admin.field.load.rated_w":`القدرة المقنّنة`,"admin.field.load.surge_factor":`معامل الإقلاع`,"admin.field.load.min_on_s":`أقل مدة وصل`,"admin.field.load.min_off_s":`أقل مدة إيقاف`,"admin.field.load.related_entities":`الكيانات المرتبطة`,"admin.field.load.override_allowed":`السماح بالتجاوز اليدوي`,"admin.field.choice.house_load_mode.none":`غير مستخدم`,"admin.field.choice.house_load_mode.measured":`مقيس بمستشعر`,"admin.field.choice.house_load_mode.derived":`مشتق من التغذية`,"admin.field.choice.house_load_mode.sum_of_loads":`مجموع الأحمال المُدارة`,"admin.field.choice.stale_policy.hold":`إبقاء الأحمال كما هي`,"admin.field.choice.stale_policy.shed":`فصل الأحمال`,"admin.field.choice.tier_preset.none":`بدون ضبط مسبق`,"admin.field.choice.tier_preset.conservative":`متحفظ (25 / 40)`,"admin.field.choice.tier_preset.balanced":`متوازن (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`جريء (45 / 60)`,"admin.field.choice.tier_preset.custom":`مخصّص`,"admin.field.choice.shed_action.turn_off":`إيقاف`,"admin.field.choice.shed_action.set_hvac_mode":`ضبط وضع التكييف`,"admin.field.choice.shed_action.set_preset":`تطبيق الضبط المسبق`,"admin.field.choice.shed_action.set_temperature":`ضبط درجة الحرارة`,"admin.field.choice.shed_action.set_operation_mode":`ضبط وضع التشغيل`,"admin.field.choice.shed_action.set_water_temperature":`ضبط درجة حرارة الماء`,"admin.field.choice.shed_action.set_number":`ضبط الرقم`,"admin.field.choice.shed_action.set_option":`اختيار خيار`,"admin.settings.allow_battery_hint":`لا يُحتسب النطاق إلا عندما يُسمح لهذا المستوى بالعمل على البطارية، والبطارية غير مسموحة بعد.`,"admin.settings.allow_battery":`السماح بالبطارية`,"admin.settings.action_value":`القيمة`,"admin.tab.settings":`الإعدادات`,"admin.settings.section.options":`إعدادات الموقع`,"admin.settings.section.sources":`المصادر`,"admin.settings.section.input_groups":`مجموعات المدخل`,"admin.settings.section.tiers":`مستويات الأولوية`,"admin.settings.section.loads":`الأحمال`,"admin.settings.add_tier":`+ إضافة مستوى أولوية`,"admin.settings.add_load":`+ إضافة حمل`,"admin.settings.changed":`معدّل`,"admin.settings.problem":`{count} مشكلة`,"admin.settings.problems":`{count} مشكلات`,"admin.settings.will_be_removed":`سيُحذف`,"admin.settings.undo":`تراجع`,"admin.settings.remove":`حذف`,"admin.settings.revert":`التراجع عن تعديلات هذا العنصر`,"admin.settings.open_in_ha":`فتح في Home Assistant`,"admin.settings.move_up":`نقل {name} إلى الأعلى`,"admin.settings.move_down":`نقل {name} إلى الأسفل`,"admin.settings.drag":`اسحب لإعادة الترتيب`,"admin.settings.moved":`نُقل {name} إلى الموضع {position}`,"admin.settings.remove_tier_title":`حذف مستوى الأولوية {name}؟ ما زالت فيه أحمال.`,"admin.settings.move_loads_to":`نقل أحماله إلى`,"admin.settings.remove_loads_too":`حذفها أيضًا`,"admin.settings.action_reset":`تغيّر الهدف، لذلك أُعيد ضبط إجراء الفصل.`,"admin.settings.read_only_note":`تُعدَّل المصادر ومجموعات المدخل في Home Assistant حاليًا`,"admin.settings.row_menu":`إجراءات إضافية`,"admin.settings.new_tier":`مستوى أولوية جديد`,"admin.settings.new_load":`حمل جديد`,"admin.settings.sensors":`المستشعرات: {count}`,"admin.settings.members":`الأعضاء: {count}`,"admin.settings.suggest_failed":`تعذّر البحث عن هذا الهدف. اخترْه مجددًا بعد أن يصبح الكيان موجودًا.`,"admin.settings.changes_region":`تغييرات غير محفوظة`,"admin.settings.count":`{count} تغييرات`,"admin.settings.count_one":`تغيير واحد`,"admin.settings.problem_count":`{count} مشكلات`,"admin.settings.problem_count_one":`مشكلة واحدة`,"admin.settings.show":`عرض`,"admin.settings.discard":`تجاهل`,"admin.settings.save":`حفظ`,"admin.settings.saving":`جارٍ الحفظ…`,"admin.settings.conflict":`تم تغيير هذا الموقع من مكان آخر، لذا لا يمكن حفظ تعديلاتك فوقه. المتأثر:`,"admin.settings.reload":`إعادة التحميل`,"admin.settings.keep_editing":`إبقاء تعديلاتي الآن`,"admin.settings.discard_confirm":`هل تريد تجاهل جميع التغييرات غير المحفوظة؟`,"admin.settings.leave_confirm":`تبقى تغييراتك غير المحفوظة في علامة تبويب المتصفح هذه. هل تريد مغادرة الصفحة؟`,"admin.settings.remove_warning":`يؤدي الحذف إلى مسح الأجهزة والكيانات والسجل الخاصة بهذه العناصر:`,"admin.settings.earlier_problems":`في هذا الموقع مشكلات محفوظة سابقًا. أصلحها لتتمكن من الحفظ.`,"admin.settings.restore":`لديك تغييرات غير محفوظة من وقت سابق في علامة تبويب المتصفح هذه.`,"admin.settings.restore_action":`استرجاع`,"admin.settings.restore_stale":`لم تعد تغييراتك السابقة غير المحفوظة مناسبة لهذا الموقع فتم تجاهلها.`,"admin.settings.save_failed":`فشل الحفظ؛ لم يتغير شيء`,"admin.settings.not_back":`لم يعد الموقع بعد الحفظ (الحالة: {state}). تحقق منه في Home Assistant.`,"admin.settings.not_loaded":`هذا الموقع غير محمّل حاليًا. تعديلاتك محفوظة.`,"admin.settings.load_failed":`تعذّرت قراءة الموقع. جارٍ إعادة المحاولة…`,"admin.settings.reloading":`تم الحفظ. جارٍ إعادة تحميل الموقع…`,"admin.settings.loading":`جارٍ تحميل الموقع…`,"admin.settings.entry_state.loaded":`محمّل`,"admin.settings.entry_state.setup_in_progress":`قيد الإعداد`,"admin.settings.entry_state.setup_error":`فشل الإعداد`,"admin.settings.entry_state.setup_retry":`بانتظار إعادة محاولة الإعداد`,"admin.settings.entry_state.not_loaded":`غير محمّل`,"admin.settings.entry_state.failed_unload":`فشل التفريغ`,"admin.settings.entry_state.migration_error":`فشل الترحيل`,"admin.settings.entry_state.unload_in_progress":`قيد التفريغ`},fr:{"common.not_set_up":`Load Shedder n'est pas configuré`,"common.site_missing":`Le site choisi est introuvable`,"common.several_sites":`Plusieurs sites trouvés. Le premier est affiché ; choisissez-en un dans les réglages de la carte.`,"common.showing_site":`Affichage : {name}.`,"common.unavailable":`Indisponible`,"common.error":`L'action a échoué : {message}`,"common.error_generic":`L'action a échoué`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Alimentation`,"supply.runtime":`il reste environ {hours}`,"supply.runtime_none":`il reste moins d'une minute`,"supply.monitor_only":`Observation seule : aucune charge n'est délestée`,"state.on":`Allumée`,"state.shed":`Délestée`,"state.restoring":`Rétablissement`,"state.override":`Forçage`,"state.locked_out":`Verrouillée`,"state.unmanaged":`Non gérée`,"state.undetermined":`Indéterminée`,"state.unavailable":`Indisponible`,"load.back":`Retour {eta}`,"load.override_until":`Forçage jusqu'à {time}`,"load.override":`Forçage`,"load.turn_on_now":`Allumer maintenant`,"load.turn_on_now_named":`Allumer maintenant · {duration}, {name}`,"load.keep_on_longer":`Ou la maintenir allumée plus longtemps`,"load.requested":`Demandé…`,"load.may_shed_again":`Peut être délestée de nouveau si l'alimentation est en surcharge.`,"load.override_unavailable":`Forçage indisponible`,"override.automatic":`Automatique`,"override.keep_on":`Garder allumée {duration}`,"override.keep_off":`Garder éteinte`,"pause.title":`Mettre le délestage en pause`,"pause.for":`Pause de {duration}`,"pause.resume":`Reprendre`,"pause.active":`Le délestage est en pause`,"generator.title":`Groupe électrogène`,"generator.start":`Démarrer le groupe électrogène`,"generator.stop":`Arrêter le groupe électrogène`,"generator.state.idle":`À l'arrêt`,"generator.state.start_requested":`Démarrage demandé`,"generator.state.starting":`Démarrage`,"generator.state.running":`En marche`,"generator.state.cooldown":`Refroidissement`,"generator.state.failed":`En échec`,"generator.state.unavailable":`Indisponible`,"tier.heading":`Palier : {name}`,"tier.none":`Sans palier`,"loads.title":`Charges`,"loads.empty":`Aucune charge à afficher`,"recent.title":`Actions récentes`,"recent.empty":`Aucune action récente`,"recent.unavailable":`Les actions récentes ne sont pas encore disponibles`,"banner.connection_lost":`Connexion perdue`,"banner.reload_needed":`L'intégration a été mise à jour. Rechargez cette page.`,"banner.reload":`Recharger`,"panel.site":`Site`,"panel.admin":`Administration`,"panel.menu":`Menu`,"panel.connecting":`Connexion aux mises à jour en direct…`,"card.site":`Site`,"card.title":`Titre`,"card.show_generators":`Afficher les groupes électrogènes`,"card.show_pause":`Afficher la commande de pause`,"admin.tab.overview":`Vue d'ensemble`,"admin.tab.trace":`Trace`,"admin.site":`Site`,"admin.sites_empty":`Aucun site configuré`,"admin.not_admin":`Ce panneau est réservé aux administrateurs`,"admin.title":`Administration de Load Shedder`,"admin.check.supply":`Alimentation`,"admin.check.tier":`Palier de priorité`,"admin.check.guard":`Protection contre la surcharge`,"admin.check.restore":`Rétablissement`,"admin.check.lockout":`Verrouillage`,"admin.check.override":`Forçage`,"admin.check.release":`Levée du délestage`,"admin.check.monitor_only":`Observation seule`,"admin.result.ok":`OK`,"admin.result.blocks":`Bloque`,"admin.result.info":`Remarque`,"admin.why.title":`Pourquoi maintenant`,"admin.why.eta":`Prévu {time}`,"admin.source.title":`Sources`,"admin.source.available":`Disponible`,"admin.source.connected":`Connecté`,"admin.source.starting":`Démarrage`,"admin.source.flow":`Flux`,"admin.source.headroom":`Puissance disponible`,"admin.source.update_interval":`Intervalle de mise à jour`,"admin.source.yes":`Oui`,"admin.source.no":`Non`,"admin.source.unknown":`Inconnu`,"admin.action.release_all":`Rétablir tout`,"admin.action.cancel_release":`Annuler le rétablissement`,"admin.action.monitor_only_on":`Activer l'observation seule`,"admin.action.monitor_only_off":`Désactiver l'observation seule`,"admin.action.clear_lockout":`Lever le verrouillage`,"admin.action.clear_failed_start":`Effacer l'échec de démarrage`,"admin.action.export":`Exporter`,"admin.action.confirm":`Confirmer`,"admin.action.cancel":`Annuler`,"admin.confirm.release_all":`Rétablir toutes les charges délestées ? Elles sont rétablies l'une après l'autre et l'alimentation peut être en surcharge.`,"admin.confirm.monitor_only_on":`Activer l'observation seule ? Rien n'est commuté tant que vous ne la désactivez pas.`,"admin.confirm.monitor_only_off":`Désactiver l'observation seule ? Les charges sont de nouveau commutées.`,"admin.banner.removed":`Ce site a été supprimé. Choisissez un autre site.`,"admin.banner.site_not_loaded":`Le site demandé n'est pas chargé. Le premier site est affiché à la place.`,"admin.banner.render_error":`Cette vue n'a pas pu être affichée. Utilisez plutôt les actions load_shedder.* des outils de développement.`,"admin.empty.loads":`Aucune charge`,"admin.empty.sources":`Aucune source`,"admin.empty.tiers":`Aucun palier`,"admin.empty.checks":`Aucune vérification`,"admin.empty.trace":`Aucune décision enregistrée`,"admin.trace.title":`Trace des décisions`,"admin.trace.filter":`Filtre`,"admin.trace.filter.all":`Tout`,"admin.trace.filter.applied":`Appliqué`,"admin.trace.filter.would":`Aurait été appliqué`,"admin.trace.filter.refused":`Refusé`,"admin.trace.filter.failed":`En échec`,"admin.export.title":`Exporter la configuration`,"admin.export.failed":`L'export a échoué : {message}`,"admin.supply.candidates":`Candidats : {names}`,"admin.supply.evidence":`Indices : {text}`,"admin.source.interval_value":`{n} s`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.cap":`Limite active : {value} W`,"admin.source.over_target":`Au-dessus de la cible`,"admin.source.over_cap":`Au-dessus de la limite active`,"admin.battery.line":`Batterie {soc} %`,"admin.battery.runtime":`Autonomie de la batterie {hours} h`,"admin.tier.allowed":`Autorisé`,"admin.tier.shed":`Délesté`,"admin.tier.level":`Niveau {level}`,"admin.load.tier_missing":`Palier introuvable`,"admin.load.why_toggle":`Pourquoi maintenant : {name}`,"admin.trace.filter_target":`Cible`,"admin.trace.filter_outcome":`Résultat`,"admin.trace.target_removed":`Cible supprimée`,"admin.trace.show_forget":`Afficher les entrées internes`,"admin.trace.action.shed":`Délestage`,"admin.trace.action.restore":`Rétablissement`,"admin.trace.action.gen_start":`Démarrage du groupe électrogène`,"admin.trace.action.gen_stop":`Arrêt du groupe électrogène`,"admin.trace.action.forget":`Oubli`,"admin.source.binding_w":`Limité par la puissance`,"admin.source.binding_a":`Limité par le courant`,"admin.status.overload":`Surcharge`,"admin.status.no_overload":`Pas de surcharge`,"admin.status.shed_level":`Niveau de délestage {level}`,"admin.status.paused_until":`En pause jusqu'à {time}`,"admin.status.release_active":`Rétablissement en cours`,"admin.banner.monitor_only":`L'observation seule est activée. Rien n'est commuté.`,"admin.release.none_shed":`Aucune charge délestée`,"admin.toolbar.monitor_only":`Observation seule`,"admin.toolbar.on":`Activée`,"admin.toolbar.off":`Désactivée`,"admin.confirm.title":`Confirmation`,"admin.sites_loading":`Chargement des sites…`,"admin.field.default":`(par défaut)`,"admin.field.not_a_number":`Saisissez un nombre.`,"admin.field.remove_value":`Retirer {value}`,"admin.field.add_value":`Ajouter`,"admin.field.none":`Non défini`,"admin.field.on":`Activé`,"admin.field.off":`Désactivé`,"admin.picker.search":`Rechercher par nom ou identifiant d'entité`,"admin.picker.no_match":`Aucune entité correspondante.`,"admin.picker.narrow":`Saisissez pour affiner la liste`,"admin.picker.used_by":`Utilisé par {name}`,"admin.picker.missing":`Introuvable`,"admin.picker.remove":`Retirer {name}`,"admin.live.unavailable":`Indisponible`,"admin.error.action_required":`Choisissez ce qu'il faut faire lors du délestage de cette charge.`,"admin.error.allowed_sources_required":`Choisissez au moins une source.`,"admin.error.band_hysteresis":`«\xA0Rétablir au-dessus de\xA0» doit être supérieur à «\xA0Délester sous\xA0».`,"admin.error.band_incomplete":`Saisissez les deux valeurs ou aucune.`,"admin.error.battery_exists":`Le site a déjà une batterie.`,"admin.error.battery_level_required":`Choisissez un capteur d'état de charge ou un capteur de tension.`,"admin.error.cap_required":`Saisissez un courant maximal ou une puissance maximale.`,"admin.error.entity_in_use":`Une autre charge gère déjà cette entité.`,"admin.error.evidence_required":`Choisissez au moins un capteur qui indique si l'alimentation est présente\xA0: capteur de puissance, de courant ou de tension, capteur marche/arrêt ou capteur de statut.`,"admin.error.hold_needs_switch":`Le mode «\xA0Maintien\xA0» nécessite une sortie de type interrupteur ou entrée logique. Choisissez-en une, ou passez en mode «\xA0Impulsion\xA0».`,"admin.error.house_load_entity_required":`Choisissez le capteur de consommation de la maison.`,"admin.error.invalid_duration":`Saisissez un nombre entier de minutes supérieur à 0.`,"admin.error.invalid_format":`Cette valeur n'est pas valide.`,"admin.error.invalid_position_map":`Associez chaque état à l'un des membres.`,"admin.error.invalid_state_map":`Utilisez uniquement connected, running, starting ou off comme valeurs, dans une liste de paires état\xA0: valeur.`,"admin.error.level_in_use":`Un autre palier a déjà ce niveau.`,"admin.error.member_in_other_group":`Une source ne peut être que dans un seul groupe.`,"admin.error.members_required":`Choisissez au moins deux sources.`,"admin.error.min_v_above_nominal":`La tension minimale ne doit pas dépasser la tension nominale.`,"admin.error.name_required":`Saisissez un nom.`,"admin.error.out_of_range":`En dehors de la plage autorisée.`,"admin.error.preferred_required":`Choisissez la source préférée parmi les membres.`,"admin.error.preset_needs_percent":`Les préréglages sont en pourcentage. Saisissez vous-même les tensions pour une batterie mesurée en volts.`,"admin.error.rated_required":`Saisissez la puissance nominale, supérieure à 0\xA0W.`,"admin.error.role_taken":`Ce capteur a le même rôle qu'un autre capteur choisi. Choisissez un seul capteur par rôle.`,"admin.error.sensor_unusable":`Ce capteur ne peut pas être utilisé ici. Choisissez un capteur de puissance, de courant ou de tension, un capteur marche/arrêt ou un capteur de statut.`,"admin.error.threshold_required":`Un capteur de tension nécessite un seuil.`,"admin.error.tier_missing":`Ce palier n'existe plus.`,"admin.error.tolerant_incomplete":`Une limite tolérante nécessite la surcharge admise et la durée pendant laquelle elle est admise.`,"admin.error.value_required":`Choisissez une valeur.`,"admin.error.unknown":`Problème : {code}`,"admin.settings.advanced":`Avancé`,"admin.settings.topic.options.general":`Général`,"admin.settings.topic.options.house_load":`Consommation de la maison`,"admin.settings.topic.options.advanced":`Délais`,"admin.settings.topic.tier.tier":`Palier de priorité`,"admin.settings.topic.tier.advanced":`Plage batterie et règles`,"admin.settings.topic.load.target":`Cible`,"admin.settings.topic.load.action":`Action de délestage`,"admin.settings.topic.load.power":`Puissance`,"admin.settings.topic.load.advanced":`Réglages`,"admin.field.options.margin_w":`Marge de sécurité`,"admin.field.options.nominal_v":`Tension nominale`,"admin.field.options.battery_floor_pct":`Seuil bas de la batterie`,"admin.field.options.notify_targets":`Destinataires des notifications`,"admin.field.options.override_durations_min":`Durées de forçage`,"admin.field.options.pause_durations_min":`Durées de pause`,"admin.field.options.house_load.mode":`Source`,"admin.field.options.house_load.entity_id":`Capteur de consommation de la maison`,"admin.field.options.restore_gap_s":`Délai entre rétablissements`,"admin.field.options.settle_s":`Temps de stabilisation`,"admin.field.options.slow_sensor_warn_s":`Alerte capteur lent`,"admin.field.options.notify_rate_limit_s":`Limite de fréquence des notifications`,"admin.field.tier.name":`Nom`,"admin.field.tier.level":`Niveau`,"admin.field.tier.allowed_sources":`Sources autorisées`,"admin.field.tier.preset":`Préréglage`,"admin.field.tier.shed_below":`Délester sous`,"admin.field.tier.restore_above":`Rétablir au-dessus de`,"admin.field.tier.band_applies_on":`Appliquer la plage sur`,"admin.field.tier.permission_entity":`Autorisation`,"admin.field.tier.surplus_min_w":`Surplus minimal`,"admin.field.tier.stale_policy":`Quand les mesures sont périmées`,"admin.field.load.name":`Nom`,"admin.field.load.entity_id":`Entité cible`,"admin.field.load.tier_id":`Palier`,"admin.field.load.order":`Ordre`,"admin.field.load.action":`Action`,"admin.field.load.power_entity":`Capteur de puissance`,"admin.field.load.current_entity":`Capteur de courant`,"admin.field.load.rated_w":`Puissance nominale`,"admin.field.load.surge_factor":`Facteur d'appel`,"admin.field.load.min_on_s":`Durée minimale d'allumage`,"admin.field.load.min_off_s":`Durée minimale d'arrêt`,"admin.field.load.related_entities":`Entités associées`,"admin.field.load.override_allowed":`Autoriser le forçage manuel`,"admin.field.choice.house_load_mode.none":`Non utilisée`,"admin.field.choice.house_load_mode.measured":`Mesurée par un capteur`,"admin.field.choice.house_load_mode.derived":`Déduite de l'alimentation`,"admin.field.choice.house_load_mode.sum_of_loads":`Somme des charges gérées`,"admin.field.choice.stale_policy.hold":`Laisser les charges en l'état`,"admin.field.choice.stale_policy.shed":`Délester les charges`,"admin.field.choice.tier_preset.none":`Aucun préréglage`,"admin.field.choice.tier_preset.conservative":`Prudent (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Équilibré (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Agressif (45 / 60)`,"admin.field.choice.tier_preset.custom":`Personnalisé`,"admin.field.choice.shed_action.turn_off":`Éteindre`,"admin.field.choice.shed_action.set_hvac_mode":`Régler le mode CVC`,"admin.field.choice.shed_action.set_preset":`Régler le préréglage`,"admin.field.choice.shed_action.set_temperature":`Régler la température`,"admin.field.choice.shed_action.set_operation_mode":`Régler le mode de fonctionnement`,"admin.field.choice.shed_action.set_water_temperature":`Régler la température de l'eau`,"admin.field.choice.shed_action.set_number":`Régler le nombre`,"admin.field.choice.shed_action.set_option":`Sélectionner une option`,"admin.settings.allow_battery_hint":`La plage ne compte que si ce palier peut fonctionner sur batterie, et la batterie n'est pas encore autorisée.`,"admin.settings.allow_battery":`Autoriser la batterie`,"admin.settings.action_value":`Valeur`,"admin.tab.settings":`Paramètres`,"admin.settings.section.options":`Paramètres du site`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Groupes d'entrée`,"admin.settings.section.tiers":`Paliers`,"admin.settings.section.loads":`Charges`,"admin.settings.add_tier":`+ Ajouter un palier`,"admin.settings.add_load":`+ Ajouter une charge`,"admin.settings.changed":`modifié`,"admin.settings.problem":`{count} problème`,"admin.settings.problems":`{count} problèmes`,"admin.settings.will_be_removed":`sera supprimé`,"admin.settings.undo":`Annuler la suppression`,"admin.settings.remove":`Supprimer`,"admin.settings.revert":`Annuler les modifications de cet élément`,"admin.settings.open_in_ha":`Ouvrir dans Home Assistant`,"admin.settings.move_up":`Monter {name}`,"admin.settings.move_down":`Descendre {name}`,"admin.settings.drag":`Glisser pour réordonner`,"admin.settings.moved":`{name} déplacé à la position {position}`,"admin.settings.remove_tier_title":`Supprimer le palier {name} ? Il contient encore des charges.`,"admin.settings.move_loads_to":`Déplacer ses charges vers`,"admin.settings.remove_loads_too":`Les supprimer aussi`,"admin.settings.action_reset":`La cible a changé, l'action de délestage a donc été réinitialisée.`,"admin.settings.read_only_note":`Les sources et les groupes d'entrée se modifient pour l'instant dans Home Assistant`,"admin.settings.row_menu":`Autres actions`,"admin.settings.new_tier":`Nouveau palier`,"admin.settings.new_load":`Nouvelle charge`,"admin.settings.sensors":`Capteurs : {count}`,"admin.settings.members":`Membres : {count}`,"admin.settings.suggest_failed":`Impossible de rechercher cette cible. Choisissez-la à nouveau quand l'entité existera.`,"admin.settings.changes_region":`Modifications non enregistrées`,"admin.settings.count":`{count} modifications`,"admin.settings.count_one":`1 modification`,"admin.settings.problem_count":`{count} problèmes`,"admin.settings.problem_count_one":`1 problème`,"admin.settings.show":`Afficher`,"admin.settings.discard":`Abandonner`,"admin.settings.save":`Enregistrer`,"admin.settings.saving":`Enregistrement…`,"admin.settings.conflict":`Ce site a été modifié ailleurs : vos modifications ne peuvent pas être enregistrées par-dessus. Concerné :`,"admin.settings.reload":`Recharger`,"admin.settings.keep_editing":`Garder mes modifications pour l'instant`,"admin.settings.discard_confirm":`Abandonner toutes vos modifications non enregistrées ?`,"admin.settings.leave_confirm":`Vos modifications non enregistrées restent dans cet onglet du navigateur. Quitter cette page ?`,"admin.settings.remove_warning":`La suppression efface les appareils, les entités et l'historique de ces éléments :`,"admin.settings.earlier_problems":`Ce site a des problèmes enregistrés auparavant. Corrigez-les pour enregistrer.`,"admin.settings.restore":`Vous avez des modifications non enregistrées dans cet onglet du navigateur.`,"admin.settings.restore_action":`Restaurer`,"admin.settings.restore_stale":`Vos anciennes modifications non enregistrées ne correspondent plus à ce site et ont été abandonnées.`,"admin.settings.save_failed":`L'enregistrement a échoué ; rien n'a été modifié`,"admin.settings.not_back":`Le site n'est pas revenu après l'enregistrement (état : {state}). Vérifiez-le dans Home Assistant.`,"admin.settings.not_loaded":`Ce site n'est pas chargé pour le moment. Vos modifications sont conservées.`,"admin.settings.load_failed":`Le site n'a pas pu être lu. Nouvelle tentative…`,"admin.settings.reloading":`Enregistré. Rechargement du site…`,"admin.settings.loading":`Chargement du site…`,"admin.settings.entry_state.loaded":`Chargé`,"admin.settings.entry_state.setup_in_progress":`Configuration en cours`,"admin.settings.entry_state.setup_error":`Échec de la configuration`,"admin.settings.entry_state.setup_retry":`Nouvelle tentative en attente`,"admin.settings.entry_state.not_loaded":`Non chargé`,"admin.settings.entry_state.failed_unload":`Échec du déchargement`,"admin.settings.entry_state.migration_error":`Échec de la migration`,"admin.settings.entry_state.unload_in_progress":`Déchargement en cours`}},ur=new Set([`ar`]);function dr(e,t){let n=e.toLowerCase().split(/[-_]/)[0]??``,r=n===`ar`||n===`fr`?n:`en`,i=t[r]??{},a=t.en??{};return{t:(e,t)=>{let n=i[e]??a[e]??e;return t===void 0?n:n.replace(/\{(\w+)\}/g,(e,n)=>n in t?String(t[n]):e)},dir:ur.has(r)?`rtl`:`ltr`,lang:r}}function ei(e){return dr(e,lr)}var ti={numberingSystem:`latn`};function ni(e){let t={numeric:`always`,style:`short`,...ti};try{return new Intl.RelativeTimeFormat(e,t)}catch{return new Intl.RelativeTimeFormat(`en`,t)}}function ri(e,t){let n=Math.floor(e/60),r=e%60;return n===0?t(`duration.min`,{n:r}):r===0?t(`duration.hour`,{n}):t(`duration.hour_min`,{h:n,m:r})}function ii(e,t,n,r){if(e===void 0)return``;let i=Date.parse(e);if(Number.isNaN(i))return``;let a=(i-t.getTime())/1e3;return a>0?`${function(e){let t=e.formatToParts(1234567,`minute`),n=t.findIndex(e=>e.type===`integer`);return t.slice(0,Math.max(n,0)).map(e=>e.value).join(``)}(ni(n))}${ri(Math.ceil(a/60),r)}`:``}function ai(e,t){let n=new Date(e);if(Number.isNaN(n.getTime()))return``;let r={timeStyle:`short`,...ti};try{return new Intl.DateTimeFormat(t,r).format(n)}catch{return new Intl.DateTimeFormat(`en`,r).format(n)}}function oi(e,t,n){let r=new Date(e);if(Number.isNaN(r.getTime()))return``;if(r.toDateString()===t.toDateString())return ai(e,n);let i={weekday:`short`,day:`numeric`,month:`short`,...r.getFullYear()===t.getFullYear()?{}:{year:`numeric`},hour:`numeric`,minute:`2-digit`,...ti};try{return new Intl.DateTimeFormat(n,i).format(r)}catch{return new Intl.DateTimeFormat(`en`,i).format(r)}}function si(e,t){if(!e.startsWith(t))return;let n=e.slice(t.length),r=/^\d+$/.test(n)?Number(n):NaN;return r>0?r:void 0}function ci(e,t){if(e===`automatic`)return t(`override.automatic`);if(e===`keep_off`)return t(`override.keep_off`);let n=si(e,`keep_on_`);return n===void 0?e:t(`override.keep_on`,{duration:ri(n,t)})}function li(e){return e instanceof Error?e.message:typeof e==`string`?e:typeof e==`object`&&e&&`message`in e&&typeof e.message==`string`?e.message:``}function ui(e){return e.callWS({type:`load_shedder/version`})}var O=[cr,o`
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
    a {
      display: inline-flex;
      align-items: center;
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      padding-inline: 8px;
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
  `];D(`ls-admin-confirm`,class extends w{static{this.properties={open:{type:Boolean},title:{type:String},body:{type:String},confirmLabel:{type:String},cancelLabel:{type:String}}}static{this.styles=[...O,o`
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
    `]}constructor(){super(),this.open=!1,this.title=``,this.body=``,this.confirmLabel=``,this.cancelLabel=``}updated(e){this.open&&e.has(`open`)&&this.renderRoot.querySelector(`[role=alertdialog]`)?.focus()}keydown(e){e.key===`Escape`&&(e.stopPropagation(),E(this,`ls-cancel`,void 0))}render(){return this.open?y`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-confirm-title"
      aria-describedby="ls-confirm-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${T(`mdi:alert-circle-outline`)}<strong id="ls-confirm-title" class="ls-grow">${this.title}</strong>
      </div>
      <div id="ls-confirm-body" class="ls-text">${this.body}</div>
      <div class="ls-row">
        <button type="button" class="ls-primary" @click=${()=>E(this,`ls-confirm`,void 0)}>
          ${this.confirmLabel}
        </button>
        <button type="button" @click=${()=>E(this,`ls-cancel`,void 0)}>${this.cancelLabel}</button>
      </div>
    </div>`:x}});var di={ok:`mdi:check-circle`,blocks:`mdi:close-circle`,info:`mdi:information-outline`};D(`ls-admin-load-why`,class extends w{static{this.properties={checks:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=O}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`}label(e){let t=this.t(`admin.check.${e}`);return t===`admin.check.${e}`?e:t}detail(e){return e.text!==null&&e.text!==``?e.text:Object.entries(e.params).map(([e,t])=>`${e}: ${String(t)}`).join(`, `)}eta(e){if(e.eta===null)return``;let t=ii(e.eta,this.now,this.lang,this.t);return t===``?``:this.t(`admin.why.eta`,{time:t})}render(){let e=Array.isArray(this.checks)?this.checks:[];if(e.length===0)return y`<div class="ls-text ls-secondary">${this.t(`admin.empty.checks`)}</div>`;let t=this.t;return y`<ul>
      ${e.map(e=>{let n=this.detail(e),r=this.eta(e);return y`<li class="ls-item">
          <div class="ls-row">
            <strong>${this.label(e.key)}</strong>
            <span class="ls-state ls-result-${e.result}"
              >${T(di[e.result]??`mdi:help-circle`)}<span
                >${t(`admin.result.${e.result}`)}</span
              ></span
            >
          </div>
          ${n===``?x:y`<div class="ls-text ls-secondary">${n}</div>`}
          ${r===``?x:y`<div class="ls-text ls-secondary">${r}</div>`}
        </li>`})}
    </ul>`}});var ea={on:`mdi:power-plug`,shed:`mdi:power-plug-off`,restoring:`mdi:clock-outline`,override:`mdi:check-circle`,locked_out:`mdi:lock`,unmanaged:`mdi:information-outline`,undetermined:`mdi:help-circle`,unavailable:`mdi:alert-circle-outline`};D(`ls-admin-overview`,class extends w{static{this.properties={overview:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},expanded:{state:!0}}}static{this.styles=O}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this.expanded=new Set}toggle(e){let t=new Set(this.expanded);t.delete(e)||t.add(e),this.expanded=t}action(e,t){E(this,`ls-admin-action`,{action:e,entityId:t})}fact(e,t){let n=this.t,[r,i]=t===!0?[`mdi:check-circle`,n(`admin.source.yes`)]:t===!1?[`mdi:close-circle`,n(`admin.source.no`)]:[`mdi:help-circle`,n(`admin.source.unknown`)];return y`<span class="ls-state">${T(r)}<span>${e}: ${i}</span></span>`}binding(e){let t=`admin.source.binding_${e}`,n=this.t(t);return n===t?e:n}source(e,t){let n=this.t,r=e.headroom,i=[];return r!=null&&(r.watts!==null&&i.push(n(`admin.source.watts`,{value:r.watts})),r.amps!==null&&i.push(n(`admin.source.amps`,{value:r.amps}))),y`<li class="ls-item" data-source=${e.id}>
      <div class="ls-row">
        <strong class="ls-grow">${e.name}</strong>
        ${this.fact(n(`admin.source.available`),e.available)}
        ${this.fact(n(`admin.source.connected`),e.connected)}
        ${e.starting?y`<span class="ls-state"
                >${T(`mdi:clock-outline`)}<span>${n(`admin.source.starting`)}</span></span
              >`:x}
      </div>
      <div class="ls-row ls-secondary">
        ${e.flow_w===null||e.flow_w===void 0?x:y`<span>${n(`admin.source.flow`)}: ${n(`admin.source.watts`,{value:e.flow_w})}</span>`}
        ${i.length===0?x:y`<span>${n(`admin.source.headroom`)}: ${i.join(` / `)}</span>`}
        ${r?.binding?y`<span>${this.binding(r.binding)}</span>`:x}
        ${t===null?x:y`<span>${n(`admin.source.cap`,{value:t})}</span>`}
        ${e.update_interval_s===null||e.update_interval_s===void 0?x:y`<span
                >${n(`admin.source.update_interval`)}:
                ${n(`admin.source.interval_value`,{n:e.update_interval_s})}</span
              >`}
      </div>
      ${r?.over_target?y`<div class="ls-state">
              ${T(`mdi:alert-circle-outline`)}<span>${n(`admin.source.over_target`)}</span>
            </div>`:x}
      ${r?.over_cap?y`<div class="ls-state">
              ${T(`mdi:alert-circle-outline`)}<span>${n(`admin.source.over_cap`)}</span>
            </div>`:x}
    </li>`}generator(e){let t=this.t,n=`generator.state.${e.state}`,r=t(n)===n?e.state:t(n),i=e.state===`failed`;return y`<li class="ls-item" data-generator=${e.id}>
      <div class="ls-row">
        <strong class="ls-grow">${e.name}</strong>
        <span class="ls-state"
          >${T(i?`mdi:alert-circle-outline`:`mdi:generator-stationary`)}<span>${r}</span></span
        >
        ${i&&e.entity_id!==null?y`<button type="button" @click=${()=>this.action(`clear_failed_start`,e.entity_id??``)}>
                ${t(`admin.action.clear_failed_start`)}
              </button>`:x}
      </div>
    </li>`}load(e){let t=this.t,n=this.expanded.has(e.id),r=`why-${e.id}`,i=ii(e.eta??void 0,this.now,this.lang,t),a=`state.${e.state}`;return y`<li class="ls-item" data-load=${e.id}>
      <div class="ls-row">
        <strong class="ls-grow">${e.name}</strong>
        <span class="ls-state ls-state-${e.state}"
          >${T(ea[e.state]??`mdi:help-circle`)}<span
            >${t(a)===a?e.state:t(a)}</span
          ></span
        >
        ${e.state===`locked_out`&&e.entity_id!==null&&e.entity_id!==void 0?y`<button type="button" @click=${()=>this.action(`clear_lockout`,e.entity_id??``)}>
                ${t(`admin.action.clear_lockout`)}
              </button>`:x}
      </div>
      ${e.reason_text?y`<div class="ls-text ls-secondary">${e.reason_text}</div>`:x}
      ${i===``?x:y`<div class="ls-text ls-secondary">${t(`load.back`,{eta:i})}</div>`}
      ${e.override_mode?y`<div class="ls-text ls-secondary">${t(`load.override`)}: ${ci(e.override_mode,t)}</div>`:x}
      <button
        type="button"
        aria-expanded=${n?`true`:`false`}
        aria-controls=${r}
        @click=${()=>this.toggle(e.id)}
      >
        ${t(`admin.load.why_toggle`,{name:e.name})}
      </button>
      <div id=${r}>
        ${n?y`<ls-admin-load-why
                .checks=${e.why}
                .t=${t}
                .lang=${this.lang}
                .now=${this.now}
              ></ls-admin-load-why>`:x}
      </div>
    </li>`}tierBlock(e,t){let n=this.t,r=e?.allowed===!0;return y`<section class="ls-section" data-tier=${e?.id??`none`}>
      <div class="ls-row">
        <h4 class="ls-grow">
          ${e===void 0?n(`admin.load.tier_missing`):`${e.name} · ${n(`admin.tier.level`,{level:e.level})}`}
        </h4>
        ${e===void 0?x:y`<span class="ls-state"
                >${T(r?`mdi:check-circle`:`mdi:power-plug-off`)}<span
                  >${n(r?`admin.tier.allowed`:`admin.tier.shed`)}</span
                ></span
              >`}
      </div>
      ${e?.reason_text?y`<div class="ls-text ls-secondary">${e.reason_text}</div>`:x}
      <ul>
        ${t.map(e=>this.load(e))}
      </ul>
    </section>`}render(){let e=this.overview;if(e===void 0)return x;let t=this.t,n=[...e.tiers].sort((e,t)=>e.level-t.level),r=new Set(n.map(e=>e.id)),i=e.loads.filter(e=>!r.has(e.tier_id)),a=t=>e.active_headroom!=null&&e.active_headroom.source_id===t?e.active_headroom.cap_w:null;return y`
      <section class="ls-section">
        <h3>${t(`supply.title`)}</h3>
        <div class="ls-text"><strong>${e.supply.source===``?e.supply.state:e.supply.source}</strong></div>
        ${e.supply.evidence===``?x:y`<div class="ls-text ls-secondary">${t(`admin.supply.evidence`,{text:e.supply.evidence})}</div>`}
        ${e.supply.candidates.length===0?x:y`<div class="ls-text ls-secondary">
                ${t(`admin.supply.candidates`,{names:e.supply.candidates.join(`, `)})}
              </div>`}
        ${e.battery===null||e.battery===void 0?x:y`<div class="ls-row" data-battery>
                ${T(`mdi:battery`)}
                ${e.battery.soc===null?x:y`<span>${t(`admin.battery.line`,{soc:e.battery.soc})}</span>`}
                ${e.battery.runtime_h===null?x:y`<span class="ls-secondary"
                        >${t(`admin.battery.runtime`,{hours:e.battery.runtime_h})}</span
                      >`}
              </div>`}
      </section>
      <section class="ls-section">
        <h3>${t(`admin.source.title`)}</h3>
        ${e.sources.length===0?y`<div class="ls-text ls-secondary">${t(`admin.empty.sources`)}</div>`:y`<ul>
                ${e.sources.map(e=>this.source(e,a(e.id)))}
              </ul>`}
      </section>
      ${e.generators.length===0?x:y`<section class="ls-section">
              <h3>${t(`generator.title`)}</h3>
              <ul>
                ${e.generators.map(e=>this.generator(e))}
              </ul>
            </section>`}
      ${n.length===0&&i.length===0?y`<div class="ls-text ls-secondary">${t(`admin.empty.tiers`)}</div>`:x}
      ${n.map(t=>this.tierBlock(t,e.loads.filter(e=>e.tier_id===t.id)))}
      ${i.length===0?x:this.tierBlock(void 0,i)}
      ${e.loads.length===0?y`<div class="ls-text ls-secondary">${t(`admin.empty.loads`)}</div>`:x}
    `}});var ta=[`applied`,`would`,`refused`,`failed`],na={applied:`mdi:check-circle`,would:`mdi:information-outline`,refused:`mdi:alert-circle-outline`,failed:`mdi:close-circle`};function ra(e){return e.startsWith(`would_`)?`would`:e===`applied`||e===`already_off`||e===`was_off`||e===`no_snapshot`?`applied`:e===`snapshot_unavailable`?`refused`:`failed`}D(`ls-admin-trace`,class extends w{static{this.properties={records:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},target:{state:!0},outcome:{state:!0},showForget:{state:!0}}}static{this.styles=O}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this.target=`all`,this.outcome=`all`,this.showForget=!1}targetName(e){return e.target_name===``?this.t(`admin.trace.target_removed`):e.target_name}actionLabel(e){let t=`admin.trace.action.${e}`,n=this.t(t);return n===t?e:n}change(e,t){this[e]=t.target.value}render(){let e=this.t,t=(Array.isArray(this.records)?this.records:[]).filter(e=>this.showForget||e.action!==`forget`),n=new Map;for(let e of t)n.has(e.target)||n.set(e.target,this.targetName(e));let r=t.filter(e=>(this.target===`all`||e.target===this.target)&&(this.outcome===`all`||ra(e.outcome)===this.outcome)).sort((e,t)=>t.seq-e.seq);return y`
      <h3>${e(`admin.trace.title`)}</h3>
      <div class="ls-row">
        <label
          >${e(`admin.trace.filter_target`)}
          <select name="target" .value=${this.target} @change=${e=>this.change(`target`,e)}>
            <option value="all">${e(`admin.trace.filter.all`)}</option>
            ${[...n].sort((e,t)=>e[1].localeCompare(t[1],this.lang)).map(([e,t])=>y`<option value=${e} ?selected=${e===this.target}>${t}</option>`)}
          </select></label
        >
        <label
          >${e(`admin.trace.filter_outcome`)}
          <select name="outcome" .value=${this.outcome} @change=${e=>this.change(`outcome`,e)}>
            <option value="all">${e(`admin.trace.filter.all`)}</option>
            ${ta.map(t=>y`<option value=${t} ?selected=${t===this.outcome}>${e(`admin.trace.filter.${t}`)}</option>`)}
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
      ${r.length===0?y`<div class="ls-text ls-secondary">${e(`admin.empty.trace`)}</div>`:y`<ul>
              ${r.map(t=>{let n=ra(t.outcome);return y`<li class="ls-item">
                  <div class="ls-row">
                    <time datetime=${t.time}>${oi(t.time,this.now,this.lang)}</time>
                    <strong class="ls-grow">${this.targetName(t)}</strong>
                    <span>${this.actionLabel(t.action)}</span>
                    <span class="ls-state"
                      >${T(na[n])}<span>${e(`admin.trace.filter.${n}`)}</span></span
                    >
                  </div>
                  ${t.text===``?x:y`<div class="ls-text ls-secondary">${t.text}</div>`}
                </li>`})}
            </ul>`}
    `}}),D(`ls-admin-change-bar`,class extends w{static{this.properties={count:{type:Number},problems:{type:Number},canSave:{type:Boolean},saving:{type:Boolean},busy:{type:Boolean},notice:{type:String},conflict:{type:Boolean},conflictNames:{attribute:!1},narrow:{type:Boolean},t:{attribute:!1}}}static{this.styles=[...O,o`
      :host {
        display: block;
        position: sticky;
        inset-block-end: 0;
        z-index: 3;
      }
      .ls-bar {
        display: flex;
        align-items: center;
        gap: var(--ls-gap);
        padding-block: 8px;
        padding-inline: 16px;
        background: var(--ls-surface);
        border-block-start: 2px solid var(--ls-accent);
      }
      .ls-bar.ls-narrow {
        flex-wrap: wrap;
      }
      .ls-bar-text {
        flex: 1 1 16ch;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-bar-actions {
        display: flex;
        flex-wrap: wrap;
        gap: var(--ls-gap);
      }
      .ls-bar button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      .ls-conflict {
        font-weight: 600;
      }
    `]}constructor(){super(),this.count=0,this.problems=0,this.canSave=!1,this.saving=!1,this.busy=!1,this.notice=`none`,this.conflict=!1,this.conflictNames=[],this.narrow=!1,this.t=e=>e}tell(e){E(this,e,void 0)}counts(){let{t:e}=this,t=this.count===1?e(`admin.settings.count_one`):e(`admin.settings.count`,{count:this.count});return this.problems===0?t:`${t} · ${this.problems===1?e(`admin.settings.problem_count_one`):e(`admin.settings.problem_count`,{count:this.problems})}`}render(){let{t:e}=this;return y`<div class=${`ls-bar ${this.narrow?`ls-narrow`:``}`} role="region" aria-label=${e(`admin.settings.changes_region`)}>
      ${this.conflict?y`<div class="ls-bar-text ls-conflict" role="alert">
              ${T(`mdi:alert-circle-outline`)} ${e(`admin.settings.conflict`)}
              <bdi>${this.conflictNames.join(`, `)}</bdi>
            </div>`:x}
      <div class="ls-bar-text" role="status" aria-live="polite">${this.counts()}</div>
      <div class="ls-bar-actions">
        ${this.conflict?y`<button type="button" ?disabled=${this.busy} @click=${()=>this.tell(`ls-reload`)}>
                ${e(`admin.settings.reload`)}
              </button>`:x}
        ${this.conflict&&this.notice===`conflict`?y`<button type="button" @click=${()=>this.tell(`ls-keep-editing`)}>
                ${e(`admin.settings.keep_editing`)}
              </button>`:x}
        ${this.problems>0&&!this.conflict?y`<button type="button" @click=${()=>this.tell(`ls-show-problems`)}>
                ${e(`admin.settings.show`)}
              </button>`:x}
        <button type="button" ?disabled=${this.busy} @click=${()=>this.tell(`ls-discard`)}>
          ${e(`admin.settings.discard`)}
        </button>
        <button type="button" ?disabled=${!this.canSave} @click=${()=>this.tell(`ls-save`)}>
          ${this.saving?e(`admin.settings.saving`):e(`admin.settings.save`)}
        </button>
      </div>
    </div>`}});var ia={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},aa=e=>(...t)=>({_$litDirective$:e,values:t}),oa=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}},{I:sa}=nr,ca=e=>e,la=()=>document.createComment(``),k=(e,t,n)=>{let r=e._$AA.parentNode,i=t===void 0?e._$AB:t._$AA;if(n===void 0)n=new sa(r.insertBefore(la(),i),r.insertBefore(la(),i),e,e.options);else{let t=n._$AB.nextSibling,a=n._$AM,o=a!==e;if(o){let t;n._$AQ?.(e),n._$AM=e,n._$AP!==void 0&&(t=e._$AU)!==a._$AU&&n._$AP(t)}if(t!==i||o){let e=n._$AA;for(;e!==t;){let t=ca(e).nextSibling;ca(r).insertBefore(e,i),e=t}}}return n},A=(e,t,n=e)=>(e._$AI(t,n),e),ua={},da=(e,t=ua)=>e._$AH=t,eo=e=>e._$AH,to=e=>{e._$AR(),e._$AA.remove()},no=(e,t,n)=>{let r=new Map;for(let i=t;i<=n;i++)r.set(e[i],i);return r},j=aa(class extends oa{constructor(e){if(super(e),e.type!==ia.CHILD)throw Error(`repeat() can only be used in text expressions`)}dt(e,t,n){let r;n===void 0?n=t:t!==void 0&&(r=t);let i=[],a=[],o=0;for(let t of e)i[o]=r?r(t,o):o,a[o]=n(t,o),o++;return{values:a,keys:i}}render(e,t,n){return this.dt(e,t,n).values}update(e,[t,n,r]){let i=eo(e),{values:a,keys:o}=this.dt(t,n,r);if(!Array.isArray(i))return this.ut=o,a;let s=this.ut??=[],c=[],l,u,d=0,f=i.length-1,p=0,m=a.length-1;for(;d<=f&&p<=m;)if(i[d]===null)d++;else if(i[f]===null)f--;else if(s[d]===o[p])c[p]=A(i[d],a[p]),d++,p++;else if(s[f]===o[m])c[m]=A(i[f],a[m]),f--,m--;else if(s[d]===o[m])c[m]=A(i[d],a[m]),k(e,c[m+1],i[d]),d++,m--;else if(s[f]===o[p])c[p]=A(i[f],a[p]),k(e,i[d],i[f]),f--,p++;else if(l===void 0&&(l=no(o,p,m),u=no(s,d,f)),l.has(s[d])){if(l.has(s[f])){let t=u.get(o[p]),n=t===void 0?null:i[t];if(n===null){let t=k(e,i[d]);A(t,a[p]),c[p]=t}else c[p]=A(n,a[p]),k(e,i[d],n),i[t]=null;p++}else to(i[f]),f--}else to(i[d]),d++;for(;p<=m;){let t=k(e,c[m+1]);A(t,a[p]),c[p++]=t}for(;d<=f;){let e=i[d++];e!==null&&to(e)}return this.ut=o,da(e,c),b}}),ro=`load_shedder`,io=50,ao=/[ً-ٰٟـ]/g;function oo(e){return e.replace(ao,``).toLowerCase()}function so(e,t){let n=e.states[t];if(n===void 0)return t;let r=n.attributes.friendly_name;return typeof r==`string`&&r.trim()!==``?r:t.split(`.`).slice(1).join(`.`).replaceAll(`_`,` `)}function co(e,t){let n=t.device_class===void 0?void 0:[t.device_class].flat();return Object.values(e.states).filter(r=>{let i=r.entity_id;if(e.entities[i]?.platform===ro||t.domains!==void 0&&!t.domains.includes(i.split(`.`)[0]??``))return!1;if(n!==void 0){let e=r.attributes.device_class;if(typeof e!=`string`||!n.includes(e))return!1}if(t.units!==void 0){let e=r.attributes.unit_of_measurement;if(typeof e!=`string`||!t.units.includes(e))return!1}return!0})}function lo(e){let t=e.attributes.friendly_name;return typeof t==`string`&&t.trim()!==``?t:e.entity_id.split(`.`).slice(1).join(`.`).replaceAll(`_`,` `)}function uo(e,t,n=io,r){let i=oo(t.trim()),a=e.filter(e=>{if(i===``)return!0;let t=e.attributes.friendly_name;return oo(`${typeof t==`string`?t:``} ${e.entity_id}`).includes(i)}),o=new Intl.Collator(r);return a.sort((e,t)=>o.compare(lo(e),lo(t))||e.entity_id.localeCompare(t.entity_id)),{matches:a.slice(0,n),more:a.length>n}}var M=e=>typeof e==`object`&&!!e&&!Array.isArray(e),N=e=>typeof e==`string`,es=e=>Array.isArray(e)?e.filter(M):[],ts=e=>es(e).filter(e=>N(e.id)),ns=(e,t=``)=>N(e)?e:t,P=e=>N(e)?e:null,rs=e=>typeof e==`number`&&Number.isFinite(e)?e:0,is=e=>e===!0;function as(e){return{...e,reason:P(e.reason),text:P(e.text),eta:P(e.eta),params:M(e.params)?e.params:{}}}function os(e){return{...e,level:rs(e.level)}}function ss(e){let t=es(e.why).filter(e=>N(e.key)&&N(e.result)).map(as);return{...e,why:t,tier_level:rs(e.tier_level),entity_id:P(e.entity_id),reason_text:P(e.reason_text),eta:P(e.eta),override_mode:P(e.override_mode),override_until:P(e.override_until)}}function cs(e){return{...e,entity_id:P(e.entity_id)}}function ls(e){var t,n;let r=M(e)?e:{};return{...r,supply:(t=r.supply,n=M(t)?t:{},{state:ns(n.state,`undetermined`),source:ns(n.source),candidates:Array.isArray(n.candidates)?n.candidates.filter(N):[],evidence:ns(n.evidence)}),sources:ts(r.sources),generators:ts(r.generators).map(cs),active_headroom:M(r.active_headroom)?r.active_headroom:null,tiers:ts(r.tiers).map(os),loads:ts(r.loads).map(ss),shed_level:rs(r.shed_level),overload:is(r.overload),monitor_only:is(r.monitor_only),release_active:is(r.release_active)}}function us(e){return{...e,reason_params:M(e.reason_params)?e.reason_params:{}}}async function ds(e){return es((await e.callWS({type:`load_shedder/admin/sites`})).sites).filter(e=>N(e.entry_id)&&N(e.name))}function ec(e,t,n){return e.connection.subscribeMessage(e=>n(M(e)&&e.removed===!0?{removed:!0}:ls(e)),{type:`load_shedder/admin/subscribe_overview`,entry_id:t},{resubscribe:!1})}function tc(e,t,n){return e.connection.subscribeMessage(e=>{var t,r;return n((t=M(e)?e:{},r={records:es(t.records).filter(e=>typeof e.seq==`number`&&N(e.text)).map(us)},t.reset===!0&&(r.reset=!0),t.removed===!0&&(r.removed=!0),r))},{type:`load_shedder/admin/subscribe_trace`,entry_id:t},{resubscribe:!1})}function nc(e,t){return e.callWS({type:`load_shedder/admin/export`,entry_id:t})}function rc(e,t){return e.callWS({type:`load_shedder/admin/config/get`,entry_id:t})}function ic(e,t,n){return e.callWS({type:`load_shedder/admin/config/validate`,entry_id:t,changes:n})}function ac(e,t,n,r){return e.callWS({type:`load_shedder/admin/config/save`,entry_id:t,changes:n,base_revision:r})}async function oc(e,t){return(await e.callWS({type:`load_shedder/admin/live_values`,entities:t})).values??[]}function sc(e,t,n){return e.callWS({type:`load_shedder/admin/config/suggest_load`,entry_id:t,...n})}async function cc(e,t){try{let n=(await e.callWS({type:`config_entries/get_single`,entry_id:t})).config_entry?.state;return N(n)?n:null}catch{return null}}function lc(e){return M(e)&&N(e.code)?e.code:void 0}var uc=50,dc=1e3;D(`ls-admin-live-value`,class extends w{static{this.properties={hass:{attribute:!1},entities:{attribute:!1},t:{attribute:!1},values:{state:!0},failed:{state:!0}}}static{this.styles=[...O,o`
      li {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.seen={},this.lastCall={},this.seq={},this.waiting=new Set,this.entities=[],this.t=e=>e,this.values={},this.failed={}}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.timer),this.timer=void 0}willUpdate(e){if(e.has(`entities`)){let t=new Map((e.get(`entities`)??[]).map(e=>[e.entity_id,e.sign??1])),n=new Map(this.entities.map(e=>[e.entity_id,e.sign??1])),r=e=>t.has(e)&&t.get(e)===n.get(e);this.values=Object.fromEntries(Object.entries(this.values).filter(([e])=>r(e))),this.failed=Object.fromEntries(Object.entries(this.failed).filter(([e])=>r(e)));for(let e of[...this.waiting])n.has(e)||this.waiting.delete(e);for(let e of Object.keys(this.seq))r(e)||(this.seq[e]=(this.seq[e]??0)+1);for(let e of n.keys())r(e)||this.waiting.add(e)}if(e.has(`hass`)&&this.hass!==void 0)for(let{entity_id:e}of this.entities)this.hass.states[e]!==this.seen[e]&&this.waiting.add(e);(e.has(`entities`)||e.has(`hass`))&&this.flushWaiting()}flushWaiting(){let e=Date.now(),t=[],n=1/0;for(let r of this.waiting){let i=(this.lastCall[r]??-1/0)+dc-e;i<=0?t.push(r):n=Math.min(n,i)}for(let e of t)this.waiting.delete(e);t.length>0&&this.request(t),clearTimeout(this.timer),this.timer=void 0,this.waiting.size>0&&(this.timer=setTimeout(()=>{this.timer=void 0,this.flushWaiting()},n))}request(e){if(this.hass===void 0)return;let t=Date.now(),n=[...new Set(e)],r=new Map(this.entities.map(e=>[e.entity_id,e.sign]));for(let e=0;e<n.length;e+=uc){let i=n.slice(e,e+uc),a=new Map;for(let e of i)this.lastCall[e]=t,this.seen[e]=this.hass.states[e],this.seq[e]=(this.seq[e]??0)+1,a.set(e,this.seq[e]);let o=i.map(e=>{let t=r.get(e);return t===void 0?{entity_id:e}:{entity_id:e,sign:t}}),s=e=>this.seq[e]===a.get(e);oc(this.hass,o).then(e=>{let t={...this.values},n={...this.failed},r=new Map(e.map(e=>[e.entity_id,e]));for(let e of i){if(!s(e))continue;let i=r.get(e);i===void 0?n[e]=!0:(t[e]=i,delete n[e])}this.values=t,this.failed=n},()=>{let e={...this.failed};for(let t of i)s(t)&&(e[t]=!0);this.failed=e})}}render(){return this.entities.length===0?x:y`<ul>
      ${this.entities.map(e=>{let t=e.entity_id;return y`<li><bdi>${t}</bdi> · ${this.failed[t]?y`<span>⚠ ${this.t(`admin.live.unavailable`)}</span>`:y`<span dir="ltr">${this.values[t]?.text??`…`}</span>`}</li>`})}
    </ul>`}});var F={band_max:{"%":100,V:1e3},error_codes:`action_required.allowed_sources_required.band_hysteresis.band_incomplete.battery_exists.battery_level_required.cap_required.entity_in_use.evidence_required.hold_needs_switch.house_load_entity_required.invalid_duration.invalid_format.invalid_position_map.invalid_state_map.level_in_use.member_in_other_group.members_required.min_v_above_nominal.name_required.out_of_range.preferred_required.preset_needs_percent.rated_required.role_taken.sensor_unusable.threshold_required.tier_missing.tolerant_incomplete.value_required`.split(`.`),load:{current_entity:{device_class:[`current`],domains:[`sensor`]},entity_id:{domains:[`switch`,`input_boolean`,`light`,`fan`,`humidifier`,`climate`,`water_heater`,`number`,`input_number`,`select`,`input_select`]},min_off_s:{max:86400,min:0,step:1,unit:`s`},min_on_s:{max:86400,min:0,step:1,unit:`s`},name:{},order:{max:9999,min:1,step:1},override_allowed:{default:!0},power_entity:{device_class:[`power`],domains:[`sensor`]},rated_w:{max:1e6,min:0,step:`any`,unit:`W`},related_entities:{default:[],multiple:!0},surge_factor:{max:20,min:1,step:`any`},tier_id:{}},load_defaults_by_domain:{climate:{min_off_s:300,min_on_s:0,override_allowed:!0,surge_factor:3},fan:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},humidifier:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:3},input_boolean:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},input_number:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},input_select:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},light:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},number:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},select:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},switch:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},water_heater:{min_off_s:300,min_on_s:0,override_allowed:!0,surge_factor:1}},nominal_v_by_country:{CA:120,JP:100,LB:220,MX:120,TW:110,US:120},nominal_v_default:230,options:{battery_floor_pct:{default:20,max:100,min:0,step:1,unit:`%`},"house_load.entity_id":{domains:[`sensor`]},"house_load.mode":{choices:[`none`,`measured`,`derived`,`sum_of_loads`],default:`none`},margin_w:{default:0,max:1e5,min:0,step:1,unit:`W`},monitor_only:{default:!0},nominal_v:{max:500,min:50,step:1,unit:`V`},notify_rate_limit_s:{default:3600,max:86400,min:0,step:1,unit:`s`},notify_targets:{default:[],domains:[`notify`],multiple:!0},override_durations_min:{choices:[`15`,`30`,`60`,`120`,`240`],default:[60,120],multiple:!0},pause_durations_min:{choices:[`15`,`30`,`60`,`120`,`240`],default:[60,120],multiple:!0},restore_gap_s:{default:30,max:3600,min:0,step:1,unit:`s`},settle_s:{default:5,max:600,min:0,step:1,unit:`s`},slow_sensor_warn_s:{default:5,max:600,min:1,step:1,unit:`s`}},presets:{aggressive:[45,60],balanced:[35,50],conservative:[25,40]},tier:{allowed_sources:{multiple:!0},band_applies_on:{default:[`battery`],multiple:!0},level:{max:999,min:1,step:1},name:{},permission_entity:{domains:[`binary_sensor`,`input_boolean`,`schedule`]},preset:{choices:[`none`,`conservative`,`balanced`,`aggressive`]},restore_above:{max:100,min:0,step:`any`,unit:`%`},shed_below:{max:100,min:0,step:`any`,unit:`%`},stale_policy:{choices:[`hold`,`shed`],default:`hold`},surplus_min_w:{max:1e6,min:0,step:`any`,unit:`W`}}},el={en:`en`,ar:`ar-u-nu-arab`,fr:`fr`},tl=/^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/;function nl(e,t){let n=e.replace(/[٠-٩۰-۹]/g,e=>{let t=e.charCodeAt(0);return String(t>=1776?t-1776:t-1632)}).replace(/[\s\u00a0\u202f\u061c\u200e\u200f]/g,``);if(n===``)return null;if(n=n.replace(/\u2212/g,`-`),t===`en`){if(n.includes(`,`)){if(!tl.test(n))return`invalid`;n=n.replace(/,/g,``)}n=n.replace(/\u066b/g,`.`).replace(/\u066c/g,``)}else n=n.replace(/\u066c/g,``).replace(/[\u066b,]/g,`.`);if(!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(n))return`invalid`;let r=Number(n);return Number.isFinite(r)?r:`invalid`}function rl(e,t){return new Intl.NumberFormat(el[t],{useGrouping:!1,maximumFractionDigits:6}).format(e)}var il=0;D(`ls-admin-field`,class extends w{static{this.properties={control:{type:String},multiple:{type:Boolean},label:{type:String},value:{attribute:!1},shownDefault:{attribute:!1},isDefault:{type:Boolean},unit:{type:String},step:{type:String},scale:{type:Number},choices:{attribute:!1},error:{type:String},t:{attribute:!1},lang:{type:String},disabled:{type:Boolean},resetKey:{attribute:!1},held:{state:!0},addText:{state:!0},addInvalid:{state:!0}}}static{this.styles=[...O,o`
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-inline-size: 0;
        padding-block: 4px;
      }
      .ls-field-label {
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      input[type="text"] {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 0;
        inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      input[aria-invalid="true"] {
        border: 2px solid var(--ls-error);
      }
      input:focus-visible,
      select:focus-visible,
      .ls-switch:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-error {
        display: flex;
        gap: 6px;
        align-items: center;
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .ls-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ls-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-block-size: 48px;
        padding-inline-start: 12px;
        border: 1px solid var(--ls-divider);
        border-radius: 24px;
      }
      .ls-chip button {
        border: none;
      }
      .ls-check {
        display: flex;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      .ls-switch-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
        cursor: pointer;
      }
      .ls-check input,
      .ls-switch {
        inline-size: 24px;
        block-size: 24px;
        margin: 0;
      }
    `]}constructor(){super(),this.uid=`ls-field-${il++}`,this.pending=!1,this.lastEmitted=void 0,this.control=`text`,this.multiple=!1,this.label=``,this.value=null,this.shownDefault=null,this.isDefault=!1,this.unit=``,this.step=``,this.scale=1,this.choices=[],this.error=``,this.t=e=>e,this.lang=`en`,this.disabled=!1,this.held=null,this.addText=``,this.addInvalid=!1}willUpdate(e){this.hasUpdated&&(e.has(`value`)&&JSON.stringify(this.value)!==JSON.stringify(this.lastEmitted)||e.has(`resetKey`))&&(this.held=null,this.addText=``,this.addInvalid=!1,this.lastEmitted=void 0,this.setPending(!1))}connectedCallback(){super.connectedCallback(),(this.held!==null||this.addInvalid)&&this.setPending(!0)}disconnectedCallback(){super.disconnectedCallback(),this.setPending(!1)}setPending(e){e!==this.pending&&(this.pending=e,E(this,`ls-field-pending`,{pending:e}))}emit(e){this.lastEmitted=e,E(this,`ls-field-change`,{value:e})}onBlur(){E(this,`ls-field-blur`,void 0)}show(e){return typeof e==`number`?rl(e/this.scale,this.lang):``}read(e){let t=nl(e,this.lang);return typeof t==`number`?Number((t*this.scale).toFixed(9)):t}onNumberInput(e){let t=e.target.value,n=this.read(t);n===`invalid`?(this.held=t,this.setPending(!0)):(this.held=null,this.setPending(!1),this.emit(n))}onTextInput(e){let t=e.target.value;this.emit(t===``?null:t)}list(){return Array.isArray(this.value)?this.value:Array.isArray(this.shownDefault)?this.shownDefault:[]}removeAt(e){this.emit(this.list().filter((t,n)=>n!==e))}commitAdd(){let e=this.addText.trim();if(e===``){this.addInvalid=!1,this.setPending(!1);return}let t=e;if(this.control===`number`){let n=this.read(e);if(n===`invalid`||n===null){this.addInvalid=!0,this.setPending(!0);return}t=n}this.addText=``,this.addInvalid=!1,this.setPending(!1),this.emit([...this.list(),t])}onAddInput(e){this.addText=e.target.value,this.addInvalid&&(this.addInvalid=!1,this.setPending(!1))}onAddKey(e){e.key===`Enter`&&(e.preventDefault(),this.commitAdd())}onChoiceChange(e){let t=e.target.value;this.emit(t===``?null:t)}onCheck(e,t){let n=this.list().map(String),r=t?[...n.filter(t=>t!==e),e]:n.filter(t=>t!==e),i=this.choices.map(e=>e.value);r.sort((e,t)=>i.indexOf(e)-i.indexOf(t)),this.emit(r)}get localError(){return this.held!==null||this.addInvalid?this.t(`admin.field.not_a_number`):``}aria(e){return e===``?{invalid:x,described:x}:{invalid:`true`,described:`${this.uid}-error`}}defaultNote(){return this.isDefault?y`<span class="ls-secondary">${this.t(`admin.field.default`)}</span>`:x}unitNote(){return this.unit===``?x:y`<span class="ls-secondary"><bdi>${this.unit}</bdi></span>`}renderSingleNumberOrText(e){let t=this.aria(e),n=this.control===`number`,r=this.held??(this.value===null||this.value===void 0?n?this.show(this.shownDefault):typeof this.shownDefault==`string`?this.shownDefault:``:n?this.show(this.value):String(this.value));return y`<div class="ls-row">
      <input
        id=${this.uid}
        type="text"
        class="ls-grow"
        dir=${n?`ltr`:x}
        inputmode=${n?`decimal`:x}
        .value=${r}
        ?disabled=${this.disabled}
        aria-invalid=${t.invalid}
        aria-describedby=${t.described}
        @input=${n?this.onNumberInput:this.onTextInput}
        @blur=${this.onBlur}
      />
      ${this.unitNote()}${this.defaultNote()}
    </div>`}renderChips(e){let t=this.aria(e),n=this.control===`number`;return y`<div class="ls-chips">
        ${this.list().map((e,t)=>{let r=n?this.show(e):String(e);return y`<span class="ls-chip"
            ><bdi>${r}</bdi
            ><button
              type="button"
              aria-label=${this.t(`admin.field.remove_value`,{value:r})}
              ?disabled=${this.disabled}
              @click=${()=>this.removeAt(t)}
            >
              ✕
            </button></span
          >`})}
      </div>
      <div class="ls-row">
        <input
          id=${this.uid}
          type="text"
          class="ls-grow"
          dir=${n?`ltr`:x}
          inputmode=${n?`decimal`:x}
          .value=${this.addText}
          ?disabled=${this.disabled}
          aria-invalid=${t.invalid}
          aria-describedby=${t.described}
          @input=${this.onAddInput}
          @keydown=${this.onAddKey}
          @blur=${()=>{this.commitAdd(),this.onBlur()}}
        />
        ${this.unitNote()}
        <button type="button" ?disabled=${this.disabled} @click=${this.commitAdd}>
          ${this.t(`admin.field.add_value`)}
        </button>
      </div>`}renderChoice(e){let t=this.aria(e);if(this.multiple){let e=new Set(this.list().map(String));return y`<div role="group" aria-labelledby="${this.uid}-label" aria-describedby=${t.described}>
        ${this.choices.map(t=>y`<label class="ls-check"
              ><input
                type="checkbox"
                .checked=${e.has(t.value)}
                ?disabled=${this.disabled}
                @change=${e=>this.onCheck(t.value,e.target.checked)}
                @blur=${this.onBlur}
              />${t.label}</label
            >`)}
      </div>`}let n=this.value===null||this.value===void 0?typeof this.shownDefault==`string`?this.shownDefault:``:String(this.value);return y`<div class="ls-row">
      <select
        id=${this.uid}
        class="ls-grow"
        .value=${n}
        ?disabled=${this.disabled}
        aria-invalid=${t.invalid}
        aria-describedby=${t.described}
        @change=${this.onChoiceChange}
        @blur=${this.onBlur}
      >
        <option value="" ?selected=${n===``}>${this.t(`admin.field.none`)}</option>
        ${this.choices.map(e=>y`<option value=${e.value} ?selected=${e.value===n}>${e.label}</option>`)}
      </select>
      ${this.defaultNote()}
    </div>`}renderToggle(e){let t=this.aria(e),n=(this.value===null||this.value===void 0?this.shownDefault:this.value)===!0;return y`<label class="ls-switch-row">
      <input
        id=${this.uid}
        class="ls-switch"
        type="checkbox"
        role="switch"
        .checked=${n}
        aria-checked=${n?`true`:`false`}
        ?disabled=${this.disabled}
        aria-invalid=${t.invalid}
        aria-describedby=${t.described}
        @change=${e=>this.emit(e.target.checked)}
        @blur=${this.onBlur}
      />
      <span class="ls-field-label ls-grow">${this.label}</span>
      <span>${n?this.t(`admin.field.on`):this.t(`admin.field.off`)}</span>${this.defaultNote()}
    </label>`}renderLabel(){return this.control===`toggle`?x:this.control===`choice`&&this.multiple?y`<span id="${this.uid}-label" class="ls-field-label">${this.label}</span>`:y`<label id="${this.uid}-label" class="ls-field-label" for=${this.uid}>${this.label}</label>`}render(){let e=this.localError||this.error,t;return t=this.control===`toggle`?this.renderToggle(e):this.control===`choice`?this.renderChoice(e):this.multiple?this.renderChips(e):this.renderSingleNumberOrText(e),y`<div class="ls-field">
      ${this.renderLabel()} ${t}
      ${e===``?x:y`<div id="${this.uid}-error" class="ls-error" role="alert">
              <span aria-hidden="true">⚠</span><span>${e}</span>
            </div>`}
    </div>`}}),D(`ls-admin-load-action`,class extends w{static{this.properties={env:{attribute:!1},suggestion:{attribute:!1}}}static{this.styles=[...O,o`
      :host {
        display: block;
      }
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-block: 4px;
      }
      .ls-field-label {
        font-weight: 600;
      }
      select,
      input.ls-value {
        box-sizing: border-box;
        min-block-size: 48px;
        inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      select:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}get action(){let e=this.env.item.action;return typeof e==`object`&&e?e:{}}get kinds(){let e=this.action.kind;return this.suggestion?.kinds??(e===void 0?[]:[e])}emit(e){E(this,`ls-piece-update`,{key:`action`,value:e})}onKind(e){let t=e.target.value;t!==``&&this.emit({kind:t})}onValue(e,t){this.emit({kind:e,value:t})}renderValue(e){let{t,lang:n}=this.env,r=this.suggestion?.values[e]??{},i=t(`admin.settings.action_value`),a=this.action.kind===e?this.action.value:void 0;if(Array.isArray(r.options)||this.suggestion?.values[e]===void 0&&typeof a==`string`){let t=r.options??[];return y`<div class="ls-field">
        <label class="ls-field-label" for="value">${i}</label>
        <input
          id="value"
          class="ls-value"
          type="text"
          list=${t.length>0?`options`:x}
          dir="ltr"
          .value=${typeof a==`string`?a:``}
          @input=${t=>{let n=t.target.value;n===``?this.emit({kind:e}):this.onValue(e,n)}}
        />
        ${t.length>0?y`<datalist id="options">${t.map(e=>y`<option value=${e}></option>`)}</datalist>`:x}
      </div>`}return y`<ls-admin-field
      control="number"
      .label=${i}
      .value=${typeof a==`number`?a:null}
      .step=${r.step===void 0?``:String(r.step)}
      .t=${t}
      .lang=${n}
      .resetKey=${this.env.resetKey}
      @ls-field-pending=${e=>{e.stopPropagation(),E(this,`ls-item-pending`,{id:this.env.id,key:`action`,pending:e.detail.pending})}}
      @ls-field-change=${t=>{t.stopPropagation();let n=t.detail.value;n==null?this.emit({kind:e}):this.onValue(e,n)}}
    ></ls-admin-field>`}render(){if(this.env===void 0)return x;let e=this.kinds;if(e.length===1&&e[0]===`turn_off`)return x;let{t}=this.env,n=this.action.kind,r=n!==void 0&&n!==`turn_off`;return y`${e.length>1?y`<div class="ls-field">
            <label class="ls-field-label" for="kind">${t(`admin.field.load.action`)}</label>
            <select id="kind" class="ls-kind" .value=${n??``} @change=${this.onKind}>
              ${n===void 0?y`<option value="" selected>${t(`admin.field.none`)}</option>`:x}
              ${e.map(e=>y`<option value=${e} ?selected=${e===n}>${t(`admin.field.choice.shed_action.${e}`)}</option>`)}
            </select>
          </div>`:x}${r?this.renderValue(n):x}`}});function I(e){let t={};return e.min!==void 0&&(t.min=e.min),e.max!==void 0&&(t.max=e.max),e.step!==void 0&&(t.step=e.step),e.unit!==void 0&&(t.unit=e.unit),e.default!==void 0&&(t.default=e.default),t}function L(e){let t={};return e.domains!==void 0&&(t.domains=e.domains),e.device_class!==void 0&&(t.device_class=e.device_class),t}function al(e,t){return t.map(t=>({value:t,label:`admin.field.choice.${e}.${t}`}))}var ol=F.load,R=e=>`admin.field.load.${e}`,z=e=>ol[e]??{},sl=F.load_defaults_by_domain,cl=e=>(t,n)=>{let r=n.entity_id,i=typeof r==`string`?r.split(`.`)[0]:void 0;return i===void 0?void 0:sl[i]?.[e]},ll=e=>({key:e,control:`number`,topic:`advanced`,advanced:!0,label:R(e),...I(z(e)),default:cl(e),clearable:!1}),ul={topic:`action`,key:`action`,errorKeys:[`action`],visible:e=>{let t=e.suggestion?.kinds;return t===void 0||t.length!==1||t[0]!==`turn_off`},render:(e,t)=>y`<ls-admin-load-action
      .env=${e}
      .suggestion=${e.suggestion}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-load-action>`},dl={type:`load`,topics:[`target`,`action`,`power`,`advanced`],fields:[{key:`name`,control:`text`,topic:`target`,label:R(`name`),clearable:!1},{key:`entity_id`,control:`sensor`,topic:`target`,label:R(`entity_id`),filter:L(z(`entity_id`))},{key:`tier_id`,control:`choice`,topic:`target`,label:R(`tier_id`),choices:`tiers`},{key:`order`,control:`number`,topic:`target`,label:R(`order`),...I(z(`order`))},{key:`power_entity`,control:`sensor`,topic:`power`,label:R(`power_entity`),filter:L(z(`power_entity`))},{key:`current_entity`,control:`sensor`,topic:`power`,label:R(`current_entity`),filter:L(z(`current_entity`))},{key:`rated_w`,control:`number`,topic:`power`,label:R(`rated_w`),...I(z(`rated_w`))},ll(`surge_factor`),ll(`min_on_s`),ll(`min_off_s`),{key:`related_entities`,control:`sensor`,multiple:!0,topic:`advanced`,advanced:!0,label:R(`related_entities`),default:z(`related_entities`).default},{key:`override_allowed`,control:`toggle`,topic:`advanced`,advanced:!0,label:R(`override_allowed`),default:z(`override_allowed`).default}],special:[ul]},eu=new Set([`monitor_only`,`group_id`]),tu=[[`tier`,`tiers`],[`load`,`loads`]];function nu(e){return{stored:e,working:{options:structuredClone(e.options),tiers:structuredClone(e.tiers),loads:structuredClone(e.loads)},added:{},removed:new Set,removalSets:{}}}function B(e){return e===``||e==null||Array.isArray(e)&&e.length===0}function ru(e,t){if(e===t)return!0;if(Array.isArray(e)||Array.isArray(t))return Array.isArray(e)&&Array.isArray(t)&&e.length===t.length&&e.every((e,n)=>ru(e,t[n]));if(typeof e==`object`&&typeof t==`object`&&e!==null&&t!==null){let n=e,r=t,i=Object.keys(n);return i.length===Object.keys(r).length&&i.every(e=>e in r&&ru(n[e],r[e]))}return!1}var iu=e=>typeof e==`object`&&!!e&&!Array.isArray(e);function V(e,t){let[n,r]=t.split(`.`,2);if(r===void 0)return e[t];let i=e[n??``];return iu(i)?i[r]:void 0}function H(e,t,n){let r={...e},[i,a]=t.split(`.`,2);if(a===void 0)return B(n)?delete r[t]:r[t]=n,r;let o=iu(r[i??``])?{...r[i??``]}:{};return B(n)?delete o[a]:o[a]=n,Object.keys(o).length===0?delete r[i??``]:r[i??``]=o,r}function au(e,t){return(e===void 0?void 0:V(e,t.key))??t.default}var ou=e=>e.filter(e=>!eu.has(e.key));function su(e,t,n){return e!==`load`||!B(t.name)||typeof t.entity_id!=`string`?t:{...t,name:n(t.entity_id)}}function cu(e,t){let n={};for(let r of ou(e)){let e=V(t,r.key);B(e)||(n=H(n,r.key,e))}return n}function lu(e,t,n){let r={},i=[];for(let a of ou(e)){let e=V(n,a.key),o=au(t,a);if(B(e)){if(a.clearable===!1)continue;B(t===void 0?void 0:V(t,a.key))||i.push(a.key)}else ru(e,o)||(r[a.key]=e)}return{set:r,unset:i}}function uu(e,t,n){let r=[],i=[],a=[];for(let[o,s]of tu){for(let[a,c]of Object.entries(e.working[s])){if(e.removed.has(a))continue;let l=su(o,c,n);if(a in e.added){r.push({op:`add`,type:o,id:a,data:cu(t(o,l),l)});continue}let{set:u,unset:d}=lu(t(o,l),e.stored[s][a],l);(Object.keys(u).length>0||d.length>0)&&i.push({op:`update`,id:a,set:u,unset:d})}for(let t of Object.keys(e.stored[s]))e.removed.has(t)&&a.push({op:`remove`,id:t})}let o={items:[...r,...i,...a]},s=lu(t(`options`,e.working.options),e.stored.options,e.working.options);return(Object.keys(s.set).length>0||s.unset.length>0)&&(o.options=s),o}var du=`0123456789ABCDEFGHJKMNPQRSTVWXYZ`;function ed(){let e=Date.now(),t=``;for(let n=0;n<10;n++)t=du.charAt(e%32)+t,e=Math.floor(e/32);let n=crypto.getRandomValues(new Uint8Array(16)),r=``;for(let e of n)r+=du.charAt(e&31);return t+r}var td=F.options,U=e=>`admin.field.options.${e}`,W=e=>td[e]??{},G=(e,t,n={})=>({key:e,control:`number`,topic:t,label:U(e),...I(W(e)),...n}),nd=e=>({key:e,control:`number`,multiple:!0,topic:`general`,label:U(e),unit:`min`,...I({default:W(e).default})}),rd={type:`options`,topics:[`general`,`house_load`,`advanced`],fields:[G(`margin_w`,`general`),G(`nominal_v`,`general`,{default:e=>e.nominal_v_default}),G(`battery_floor_pct`,`general`,{visible:e=>e.has_battery}),{key:`notify_targets`,control:`sensor`,multiple:!0,topic:`general`,label:U(`notify_targets`),filter:L(W(`notify_targets`)),default:W(`notify_targets`).default},nd(`override_durations_min`),nd(`pause_durations_min`),{key:`house_load.mode`,control:`choice`,topic:`house_load`,label:U(`house_load.mode`),choices:al(`house_load_mode`,F.options[`house_load.mode`].choices),default:F.options[`house_load.mode`].default,errorKeys:[`house_load`]},{key:`house_load.entity_id`,control:`sensor`,topic:`house_load`,label:U(`house_load.entity_id`),filter:L(W(`house_load.entity_id`)),visible:(e,t)=>V(t,`house_load.mode`)===`measured`,errorKeys:[`house_load.entity_id`,`house_load`]},G(`restore_gap_s`,`advanced`,{advanced:!0}),G(`settle_s`,`advanced`,{advanced:!0}),G(`slow_sensor_warn_s`,`advanced`,{advanced:!0}),G(`notify_rate_limit_s`,`advanced`,{advanced:!0})]};D(`ls-admin-tier-preset`,class extends w{static{this.properties={env:{attribute:!1}}}static{this.styles=[...O,o`
      :host {
        display: block;
      }
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-block: 4px;
      }
      .ls-field-label {
        font-weight: 600;
      }
      .ls-hint {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        color: var(--ls-text);
      }
      select:focus-visible,
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}get presets(){return this.env.ctx.presets}current(){let e=V(this.env.item,`shed_below`),t=V(this.env.item,`restore_above`);if(e==null&&t==null)return`none`;for(let[n,r]of Object.entries(this.presets))if(r[0]===e&&r[1]===t)return n;return`custom`}emitUpdate(e,t){E(this,`ls-piece-update`,{key:e,value:t})}onChange(e){let t=e.target.value;if(t===`custom`)return;let n=this.presets[t];this.emitUpdate(`shed_below`,n?.[0]??null),this.emitUpdate(`restore_above`,n?.[1]??null)}get lacksBattery(){let e=this.env.item.allowed_sources;return!(Array.isArray(e)&&e.includes(`battery`))}updated(){let e=this.shadowRoot?.querySelector(`select`);e&&this.env!==void 0&&(e.value=this.current())}render(){if(this.env===void 0)return x;let{t:e,ctx:t}=this.env,n=this.current(),r=[...Object.keys(this.presets),...n===`custom`?[`custom`]:[]],i=t.has_battery&&n!==`none`&&n!==`custom`&&this.lacksBattery;return y`<div class="ls-field">
      <label class="ls-field-label" for="preset">${e(`admin.field.tier.preset`)}</label>
      <select id="preset" @change=${this.onChange}>
        ${[`none`,...r].map(t=>y`<option value=${t}>${e(`admin.field.choice.tier_preset.${t}`)}</option>`)}
      </select>
      ${i?y`<div class="ls-hint" role="note">
              <span>${e(`admin.settings.allow_battery_hint`)}</span>
              <button
                type="button"
                @click=${()=>{let e=this.env.item.allowed_sources;this.emitUpdate(`allowed_sources`,[...Array.isArray(e)?e:[],`battery`])}}
              >
                ${e(`admin.settings.allow_battery`)}
              </button>
            </div>`:x}
    </div>`}});var id=F.tier,K=e=>`admin.field.tier.${e}`,q=e=>id[e]??{},ad=F.band_max,od=e=>e.ctx.band_unit??``,sd={topic:`tier`,key:`preset`,errorKeys:[`preset`],visible:e=>e.ctx.has_battery&&e.ctx.band_unit===`%`,render:(e,t)=>y`<ls-admin-tier-preset
      .env=${e}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-tier-preset>`},cd=e=>({key:e,control:`number`,topic:`advanced`,advanced:!0,label:K(e),...I(q(e)),unit:od,max:e=>ad[od(e)]??0,visible:e=>e.has_battery}),ld={type:`tier`,topics:[`tier`,`advanced`],fields:[{key:`name`,control:`text`,topic:`tier`,label:K(`name`)},{key:`level`,control:`number`,topic:`tier`,label:K(`level`),...I(q(`level`))},{key:`allowed_sources`,control:`choice`,multiple:!0,topic:`tier`,label:K(`allowed_sources`),choices:`tier_sources`},cd(`shed_below`),cd(`restore_above`),{key:`band_applies_on`,control:`choice`,multiple:!0,topic:`advanced`,advanced:!0,label:K(`band_applies_on`),choices:`tier_sources`,default:q(`band_applies_on`).default,visible:e=>e.has_battery},{key:`permission_entity`,control:`sensor`,topic:`advanced`,advanced:!0,label:K(`permission_entity`),filter:L(q(`permission_entity`))},{key:`surplus_min_w`,control:`number`,topic:`advanced`,advanced:!0,label:K(`surplus_min_w`),...I(q(`surplus_min_w`)),visible:e=>e.has_solar},{key:`stale_policy`,control:`choice`,topic:`advanced`,advanced:!0,label:K(`stale_policy`),choices:al(`stale_policy`,F.tier.stale_policy.choices),default:q(`stale_policy`).default}],special:[sd]};function ud(e,t){return typeof e==`function`?e(t):e}function dd(e,t,n){let r=e.default;return typeof r==`function`?r(t,n):r}function ef(e,t,n){return e.visible===void 0||e.visible(t,n)}function tf(e,t){if(e===`options`)return rd;if(e===`tier`)return ld;if(e===`load`)return dl;throw Error(`no editor fields for ${e}`)}function nf(e,t,n){let r=tf(e,t).fields.filter(e=>ef(e,n,t)).map(e=>{let r={key:e.key},i=dd(e,n,t);return i!==void 0&&(r.default=i),e.clearable!==void 0&&(r.clearable=e.clearable),r});return e===`load`&&r.push({key:`action`}),r}var rf=0;D(`ls-admin-entity-picker`,class extends w{static{this.properties={hass:{attribute:!1},filter:{attribute:!1},multiple:{type:Boolean},value:{attribute:!1},usedBy:{attribute:!1},label:{type:String},error:{type:String},t:{attribute:!1},lang:{type:String},disabled:{type:Boolean},open:{state:!0},query:{state:!0},active:{state:!0}}}static{this.styles=[...O,o`
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-inline-size: 0;
        padding-block: 4px;
      }
      .ls-field-label {
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .ls-combo {
        position: relative;
      }
      input {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 0;
        inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      input[aria-invalid="true"] {
        border: 2px solid var(--ls-error);
      }
      input:focus-visible,
      .ls-chip button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-listbox {
        position: absolute;
        inset-inline: 0;
        z-index: 2;
        max-block-size: 320px;
        overflow-y: auto;
        margin-block-start: 2px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-option {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        column-gap: 8px;
        min-block-size: 48px;
        padding-block: 4px;
        padding-inline: 12px;
        cursor: pointer;
        overflow-wrap: anywhere;
      }
      .ls-option.ls-active {
        outline: 2px solid var(--ls-accent);
        outline-offset: -2px;
      }
      .ls-note {
        padding-block: 8px;
        padding-inline: 12px;
        color: var(--ls-text-secondary);
      }
      .ls-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ls-chip {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
        min-block-size: 48px;
        padding-inline-start: 12px;
        border: 1px solid var(--ls-divider);
        border-radius: 24px;
        overflow-wrap: anywhere;
      }
      .ls-chip button {
        min-inline-size: 48px;
        min-block-size: 48px;
        border: none;
      }
      .ls-missing {
        color: var(--ls-error);
        font-weight: 600;
      }
      .ls-error {
        display: flex;
        gap: 6px;
        align-items: center;
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.uid=`ls-picker-${rf++}`,this.filter={},this.multiple=!1,this.value=null,this.usedBy={},this.label=``,this.error=``,this.t=e=>e,this.lang=`en`,this.disabled=!1,this.open=!1,this.query=``,this.active=-1}updated(e){!e.has(`active`)||!this.open||this.active<0||this.renderRoot.querySelector(`#${this.uid}-opt-${this.active}`)?.scrollIntoView({block:`nearest`})}chosen(){return Array.isArray(this.value)?this.value:typeof this.value==`string`&&this.value!==``?[this.value]:[]}shown(){return this.open?uo(co(this.hass,this.filter),this.query,void 0,this.lang):{matches:[],more:!1}}emit(e){E(this,`ls-field-change`,{value:e})}close(){this.open=!1,this.query=``,this.active=-1}pick(e){if(this.multiple){let t=this.chosen();this.emit(t.includes(e)?t.filter(t=>t!==e):[...t,e])}else this.emit(e);this.close()}removeId(e){this.emit(this.multiple?this.chosen().filter(t=>t!==e):null)}onInput(e){this.query=e.target.value,this.open=!0,this.active=-1}onKey(e){let t=this.shown().matches.length;switch(e.key){case`ArrowDown`:case`ArrowUp`:{if(e.preventDefault(),!this.open){this.open=!0;return}if(t===0)return;let n=e.key===`ArrowDown`?1:-1;this.active=this.active<0?n===1?0:t-1:Math.min(t-1,Math.max(0,this.active+n));return}case`Home`:case`End`:if(!this.open||t===0)return;e.preventDefault(),this.active=e.key===`Home`?0:t-1;return;case`Enter`:{if(!this.open)return;e.preventDefault();let t=this.shown().matches[this.active];t!==void 0&&this.pick(t.entity_id);return}case`Escape`:if(!this.open)return;e.preventDefault(),e.stopPropagation(),this.close()}}onBlur(){this.close(),E(this,`ls-field-blur`,void 0)}renderChip(e){let t=this.hass.states[e]!==void 0,n=so(this.hass,e);return y`<span class="ls-chip"
      >${t?y`<span>${n}</span> <bdi class="ls-secondary">${e}</bdi>`:y`<bdi>${e}</bdi> <span class="ls-missing">⚠ ${this.t(`admin.picker.missing`)}</span>`}<button
        type="button"
        aria-label=${this.t(`admin.picker.remove`,{name:t?n:e})}
        ?disabled=${this.disabled}
        @click=${()=>this.removeId(e)}
      >
        ✕
      </button></span
    >`}renderOption(e,t,n){let r=e.entity_id,i=this.usedBy[r],a=e.attributes.unit_of_measurement,o=`${e.state}${typeof a==`string`&&a!==``?` ${a}`:``}`,s=n.includes(r),c=this.multiple?s:t===this.active;return y`<div
      id="${this.uid}-opt-${t}"
      class="ls-option ${t===this.active?`ls-active`:``}"
      role="option"
      aria-selected=${c?`true`:`false`}
      @click=${()=>this.pick(r)}
    >
      ${s?y`<span aria-hidden="true">✓</span>`:x}
      <span>${so(this.hass,r)}</span>
      <bdi class="ls-secondary">${r}</bdi>
      <span class="ls-secondary" dir="ltr">${o}</span>
      ${i===void 0?x:y`<span class="ls-secondary">${this.t(`admin.picker.used_by`,{name:i})}</span>`}
    </div>`}render(){let e=this.chosen(),{matches:t,more:n}=this.shown(),r=`${this.uid}-list`,i=`${this.uid}-error`;return y`<div class="ls-field">
      <label class="ls-field-label" for=${this.uid}>${this.label}</label>
      ${e.length===0?x:y`<div class="ls-chips">${e.map(e=>this.renderChip(e))}</div>`}
      <div class="ls-combo">
        <input
          id=${this.uid}
          type="text"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          aria-expanded=${this.open?`true`:`false`}
          aria-controls=${r}
          aria-activedescendant=${this.open&&this.active>=0?`${this.uid}-opt-${this.active}`:x}
          aria-invalid=${this.error===``?x:`true`}
          aria-describedby=${this.error===``?x:i}
          placeholder=${this.t(`admin.picker.search`)}
          .value=${this.query}
          ?disabled=${this.disabled}
          @input=${this.onInput}
          @keydown=${this.onKey}
          @click=${()=>this.open=!0}
          @blur=${this.onBlur}
        />
        <div
          id=${r}
          class="ls-listbox"
          role="listbox"
          aria-label=${this.label}
          aria-multiselectable=${this.multiple?`true`:x}
          ?hidden=${!this.open}
          @mousedown=${e=>e.preventDefault()}
        >
          ${t.map((t,n)=>this.renderOption(t,n,e))}
          ${this.open&&t.length===0?y`<div class="ls-note">${this.t(`admin.picker.no_match`)}</div>`:x}
          ${n?y`<div class="ls-note">${this.t(`admin.picker.narrow`)}</div>`:x}
        </div>
      </div>
      ${this.error===``?x:y`<div id=${i} class="ls-error" role="alert">
              <span aria-hidden="true">⚠</span><span>${this.error}</span>
            </div>`}
    </div>`}});function af(e,t){let n=`admin.error.${t}`,r=e(n);return r===n?e(`admin.error.unknown`,{code:t}):r}function of(e){return e.errorKeys??[e.key,e.key.split(`.`)[0]??e.key]}function sf(e,t){let n=new Map,r=[];for(let[i,a]of Object.entries(e)){let e=t.findIndex(e=>e.visible&&e.errorKeys.includes(i));e===-1||n.has(e)?r.push(a):n.set(e,a)}return{byField:n,top:r}}D(`ls-admin-item-editor`,class extends w{static{this.properties={fields:{attribute:!1},env:{attribute:!1},errors:{attribute:!1},resetKey:{attribute:!1},disabled:{type:Boolean}}}static{this.styles=[...O,o`
      section,
      details {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-block: 8px;
      }
      details {
        border-block-start: 1px solid var(--ls-divider);
      }
      .ls-topic-title {
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
      }
      summary {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
        cursor: pointer;
      }
      summary:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      ul.ls-top-errors {
        margin: 0;
        padding-inline-start: 20px;
        color: var(--ls-error);
        font-weight: 600;
      }
      .ls-error {
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.errors={},this.disabled=!1}emitChange(e,t){E(this,`ls-item-change`,{id:this.env.id,key:e,value:t})}onFieldChange(e,t){t.stopPropagation();let{ctx:n,item:r}=this.env,i=t.detail.value;B(i)&&e.clearable===!1&&(i=dd(e,n,r)??null),this.emitChange(e.key,i)}onFieldPending(e,t){t.stopPropagation(),E(this,`ls-item-pending`,{id:this.env.id,key:e.key,pending:t.detail.pending})}choicesOf(e){let{choices:t}=e,{ctx:n,draft:r,t:i}=this.env;if(t===void 0)return[];if(t===`tier_sources`)return n.tier_sources.map(e=>({value:e.id,label:e.name??e.id}));if(t===`tiers`){let e=e=>{let t=r.working.tiers[e]?.level;return typeof t==`number`?t:2**53-1};return Object.keys(r.working.tiers).filter(e=>!r.removed.has(e)).sort((t,n)=>e(t)-e(n)).map(e=>{let t=r.working.tiers[e]?.name;return{value:e,label:typeof t==`string`&&t!==``?t:e}})}return typeof t==`function`?ud(t,this.env)??[]:t.map(e=>({value:e.value,label:i(e.label)}))}renderField(e,t){let{ctx:n,item:r,t:i,lang:a}=this.env,o=V(r,e.key),s=o===void 0?null:o,c=i(e.label),l={onChange:t=>this.onFieldChange(e,t),onPending:t=>this.onFieldPending(e,t)};if(e.control===`sensor`)return y`<ls-admin-entity-picker
        .hass=${this.env.hass}
        .filter=${e.filter??{}}
        .usedBy=${e.key===`entity_id`?this.env.usedBy??{}:{}}
        ?multiple=${e.multiple===!0}
        .value=${s}
        .label=${c}
        .error=${t}
        .t=${i}
        .lang=${a}
        ?disabled=${this.disabled}
        @ls-field-change=${l.onChange}
      ></ls-admin-entity-picker>`;let u=dd(e,n,r);return y`<ls-admin-field
      .control=${e.control}
      ?multiple=${e.multiple===!0}
      .label=${c}
      .value=${s}
      .shownDefault=${u??null}
      ?isDefault=${B(s)&&u!==void 0}
      .unit=${ud(e.unit,this.env)??``}
      .step=${e.step===void 0?``:String(e.step)}
      .scale=${e.scale??1}
      .choices=${this.choicesOf(e)}
      .error=${t}
      .t=${i}
      .lang=${a}
      .resetKey=${this.resetKey}
      ?disabled=${this.disabled}
      @ls-field-change=${l.onChange}
      @ls-field-pending=${l.onPending}
    ></ls-admin-field>`}renderTopic(e,t,n){let{t:r}=this.env,i=j(t,({entry:e})=>e.kind===`field`?`f:${e.field.key}`:`p:${e.piece.key}`,({entry:e,index:t})=>{let i=n.get(t),a=i===void 0?``:af(r,i);return e.kind===`field`?this.renderField(e.field,a):y`${e.piece.render(this.env,(e,t)=>this.emitChange(e,t))}${a===``?x:y`<div class="ls-error" role="alert">${a}</div>`}`}),a=r(`admin.settings.topic.${this.fields.type}.${e}`);return t.every(({entry:e})=>e.kind===`field`&&e.field.advanced===!0)?y`<section data-topic=${e}>
      <details ?open=${t.some(({index:e})=>n.has(e))}>
        <summary>
          <span class="ls-topic-title">${a}</span>
          <span class="ls-secondary">${r(`admin.settings.advanced`)}</span>
        </summary>
        ${i}
      </details>
    </section>`:y`<section data-topic=${e}>
        <h3 class="ls-topic-title">${a}</h3>
        ${i}
      </section>`}render(){if(this.env===void 0||this.fields===void 0)return x;let{ctx:e,item:t,t:n}=this.env,r=[...this.fields.fields.map(e=>({kind:`field`,field:e})),...(this.fields.special??[]).map(e=>({kind:`piece`,piece:e}))],i=r.map(n=>n.kind===`field`?ef(n.field,e,t):n.piece.visible===void 0||n.piece.visible(this.env)),{byField:a,top:o}=sf(this.errors,r.map((e,t)=>({errorKeys:e.kind===`field`?of(e.field):e.piece.errorKeys,visible:i[t]??!1}))),s=this.fields.topics.map(e=>({topic:e,entries:r.map((e,t)=>({entry:e,index:t})).filter(({entry:t,index:n})=>i[n]===!0&&(t.kind===`field`?t.field.topic:t.piece.topic)===e)}));return y`${o.length===0?x:y`<ul class="ls-top-errors" role="alert">
            ${o.map(e=>y`<li>${af(n,e)}</li>`)}
          </ul>`}
    ${s.filter(e=>e.entries.length>0).map(e=>this.renderTopic(e.topic,e.entries,a))}`}}),D(`ls-admin-remove-prompt`,class extends w{static{this.properties={open:{type:Boolean},tierName:{type:String},loadNames:{attribute:!1},targets:{attribute:!1},t:{attribute:!1}}}static{this.styles=[...O,o`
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
      button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
    `]}constructor(){super(),this.open=!1,this.tierName=``,this.loadNames=[],this.targets=[],this.t=e=>e}updated(e){this.open&&e.has(`open`)&&this.renderRoot.querySelector(`[role=alertdialog]`)?.focus()}keydown(e){e.key===`Escape`&&(e.stopPropagation(),E(this,`ls-cancel`,void 0))}plan(e){E(this,`ls-remove-plan`,{plan:e})}moveLoads(){let e=this.renderRoot.querySelector(`select`)?.value??this.targets[0]?.id;e!==void 0&&e!==``&&this.plan({moveTo:e})}render(){if(!this.open)return x;let{t:e}=this;return y`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-remove-title"
      aria-describedby="ls-remove-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${T(`mdi:alert-circle-outline`)}
        <strong id="ls-remove-title" class="ls-grow"
          >${e(`admin.settings.remove_tier_title`,{name:this.tierName})}</strong
        >
      </div>
      <div id="ls-remove-body" class="ls-text">
        <bdi>${this.loadNames.join(`, `)}</bdi>
      </div>
      <div class="ls-row">
        ${this.targets.length===0?x:y`<button type="button" class="ls-primary" @click=${this.moveLoads}>
                  ${e(`admin.settings.move_loads_to`)}
                </button>
                <select aria-label=${e(`admin.settings.move_loads_to`)}>
                  ${this.targets.map(e=>y`<option value=${e.id}>${e.label}</option>`)}
                </select>`}
      </div>
      <div class="ls-row">
        <button type="button" @click=${()=>this.plan(`remove-loads`)}>${e(`admin.settings.remove_loads_too`)}</button>
        <button type="button" @click=${()=>E(this,`ls-cancel`,void 0)}>${e(`admin.action.cancel`)}</button>
      </div>
    </div>`}});var cf=1;function J(e){return{stored:e.stored,working:{options:e.working.options,tiers:{...e.working.tiers},loads:{...e.working.loads}},added:{...e.added},removed:new Set(e.removed),removalSets:{...e.removalSets}}}var lf=e=>typeof e?.level==`number`?e.level:0;function uf(e,t){let n=J(e),r=ed(),i=Object.values(e.working.tiers).map(lf);return n.working.tiers[r]={name:``,level:i.length===0?1:Math.max(...i)+1,allowed_sources:[...t.tier_default_sources]},n.added[r]=`tier`,[n,r]}function df(e,t){let n=J(e),r=ed();return n.working.loads[r]={entity_id:``,tier_id:t,name:``},n.added[r]=`load`,[n,r]}var ep=e=>typeof e?.order==`number`?e.order:0;function tp(e,t,n,r){let i=J(e),a={...e.working.loads[t]??{}};if(r.isNew){a={...a,...structuredClone(n.defaults)},n.power_entity!==null&&(a.power_entity=n.power_entity),a.related_entities=[...n.related_entities];let r=a.tier_id,i=Object.entries(e.working.loads).filter(([n,i])=>n!==t&&n in e.added&&i.tier_id===r),o=i.length===0?0:Math.max(...i.map(([,e])=>ep(e)))+1;a.order=Math.max(n.next_order??1,o)}else a=H(a,`power_entity`,n.power_entity),a=H(a,`current_entity`,null),a=H(a,`related_entities`,[...n.related_entities]);let o=!1,s=a.action,c=typeof s==`object`&&s?s.kind:void 0;return c===void 0?n.default_action!==null&&(a.action={...n.default_action}):typeof c==`string`&&n.kinds.includes(c)||(o=!0,n.default_action===null?delete a.action:a.action={...n.default_action}),i.working.loads[t]=a,{draft:i,actionReset:o}}function np(e,t){let n=J(e),r=t.map(t=>lf(e.working.tiers[t])).sort((e,t)=>e-t);return t.forEach((t,i)=>{let a=e.working.tiers[t];a!==void 0&&(n.working.tiers[t]={...a,level:r[i]})}),n}function rp(e,t,n){let r=Object.entries(e.working.tiers).filter(([t])=>!e.removed.has(t)).sort(([,e],[,t])=>lf(e)-lf(t)).map(([e])=>e),i=r.indexOf(t),a=i+n;if(i<0||a<0||a>=r.length)return e;let o=[...r];return[o[i],o[a]]=[o[a],o[i]],np(e,o)}function ip(e,t){return Object.entries(e.working.loads).filter(([n,r])=>r.tier_id===t&&!e.removed.has(n)).map(([e])=>e)}function ap(e,t,n){let r=J(e),i={moved:{},removed:[t]};if(t in e.working.tiers&&n!==void 0)for(let a of ip(e,t)){let t=e.working.loads[a];n===`remove-loads`?i.removed.push(a):(i.moved[a]=String(t.tier_id),r.working.loads[a]={...t,tier_id:n.moveTo})}for(let t of i.removed)t in e.added?(delete r.working.tiers[t],delete r.working.loads[t],delete r.added[t]):r.removed.add(t);return r.removalSets[t]=i,r}function op(e,t){let n=e.removalSets[t];if(n===void 0||!e.removed.has(t))return e;let r=J(e);for(let e of n.removed)r.removed.delete(e);for(let[e,t]of Object.entries(n.moved)){let n=r.working.loads[e];n!==void 0&&(r.working.loads[e]={...n,tier_id:t})}return delete r.removalSets[t],r}function sp(e,t){let n=J(e);for(let[r,i]of[[`tier`,`tiers`],[`load`,`loads`]])t in e.working[i]&&(e.added[t]===r?(delete n.working[i][t],delete n.added[t]):t in e.stored[i]&&(n.working[i][t]=structuredClone(e.stored[i][t])));return n}function cp(e){return nu(e.stored)}function lp(e){return JSON.stringify({v:cf,base_revision:e.stored.revision,working:e.working,added:e.added,removed:[...e.removed],removalSets:e.removalSets})}var Y=e=>typeof e==`object`&&!!e&&!Array.isArray(e);function up(e,t){if(t===null)return null;let n;try{n=JSON.parse(t)}catch{return null}if(!Y(n)||n.v!==cf)return null;let r=n.working;return typeof n.base_revision!=`string`||!Y(r)||!Y(r.options)||!Y(r.tiers)||!Y(r.loads)||!Y(n.added)||!Array.isArray(n.removed)||!Y(n.removalSets)?null:n.base_revision===e.revision?{draft:{stored:e,working:r,added:n.added,removed:new Set(n.removed),removalSets:n.removalSets}}:{stale:!0}}var dp=(e,t)=>{let n=e.working.tiers[t]?.level;return typeof n==`number`?n:2**53-1};D(`ls-admin-tier-list`,class extends w{static{this.properties={draft:{attribute:!1},t:{attribute:!1},announcement:{state:!0},dragOrder:{state:!0}}}static{this.styles=[...O,o`
      li {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        border-block-end: 1px solid var(--ls-divider);
        padding-block: 4px;
      }
      li.ls-dragging {
        background: var(--ls-surface);
        outline: 2px solid var(--ls-accent);
      }
      .ls-controls {
        display: flex;
        flex-direction: column;
      }
      .ls-controls button,
      .ls-handle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      .ls-handle {
        cursor: grab;
        touch-action: none;
        user-select: none;
        color: var(--ls-text-secondary);
      }
      .ls-body {
        flex: 1 1 0;
        min-inline-size: 0;
      }
      .ls-live {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    `]}constructor(){super(),this.t=e=>e,this.announcement=``}ids(){return Object.keys(this.draft.working.tiers).sort((e,t)=>dp(this.draft,e)-dp(this.draft,t))}nameOf(e){let t=this.draft.working.tiers[e]?.name;return typeof t==`string`&&t!==``?t:e}move(e,t){let n=rp(this.draft,e,t);if(n===this.draft)return;let r=Object.keys(n.working.tiers).filter(e=>!n.removed.has(e)).sort((e,t)=>dp(n,e)-dp(n,t)).indexOf(e);this.refocus={id:e,dir:t<0?`up`:`down`},this.announcement=this.t(`admin.settings.moved`,{name:this.nameOf(e),position:r+1}),E(this,`ls-draft-change`,{draft:n})}liveIds(){return this.ids().filter(e=>!this.draft.removed.has(e))}down(e,t){this.drag={id:e,from:this.liveIds()},this.dragOrder=this.drag.from,t.currentTarget.setPointerCapture?.(t.pointerId)}moveTo(e){if(this.drag===void 0)return;let{id:t,from:n}=this.drag,r=new Map([...this.renderRoot.querySelectorAll(`li[data-id]`)].map(e=>[e.dataset.id??``,e])),i=n.filter(e=>e!==t),a=i.filter(t=>{let n=r.get(t)?.getBoundingClientRect();return n!==void 0&&n.top+n.height/2<e.clientY}).length;this.dragOrder=[...i.slice(0,a),t,...i.slice(a)]}up(){if(this.drag===void 0)return;let{from:e}=this.drag,t=this.dragOrder??e;this.drag=void 0,this.dragOrder=void 0,t.every((t,n)=>t===e[n])||E(this,`ls-draft-change`,{draft:np(this.draft,t)})}cancel(){this.drag=void 0,this.dragOrder=void 0}updated(e){if(this.refocus!==void 0&&e.has(`draft`)){let{id:e,dir:t}=this.refocus;this.refocus=void 0,this.renderRoot.querySelector(`button[data-id="${e}"][data-dir="${t}"]`)?.focus()}}render(){if(this.draft===void 0)return x;let{t:e}=this,t=this.liveIds();return y`<ul>
        ${j([...this.dragOrder??t,...this.ids().filter(e=>this.draft.removed.has(e))],e=>e,n=>{let r=this.nameOf(n),i=this.draft.removed.has(n);return y`<li data-id=${n} class=${this.drag?.id===n?`ls-dragging`:``}>
              ${i?x:y`<div class="ls-controls">
                      <span
                        class="ls-handle"
                        data-handle=${n}
                        role="img"
                        aria-label=${e(`admin.settings.drag`)}
                        @pointerdown=${e=>this.down(n,e)}
                        @pointermove=${e=>this.moveTo(e)}
                        @pointerup=${()=>this.up()}
                        @pointercancel=${()=>this.cancel()}
                        >⋮⋮</span
                      >
                      <button
                        type="button"
                        data-id=${n}
                        data-dir="up"
                        aria-label=${e(`admin.settings.move_up`,{name:r})}
                        aria-disabled=${t.indexOf(n)===0?`true`:`false`}
                        @click=${()=>this.move(n,-1)}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        data-id=${n}
                        data-dir="down"
                        aria-label=${e(`admin.settings.move_down`,{name:r})}
                        aria-disabled=${t.indexOf(n)===t.length-1?`true`:`false`}
                        @click=${()=>this.move(n,1)}
                      >
                        ▼
                      </button>
                    </div>`}
              <div class="ls-body"><slot name=${n}></slot></div>
            </li>`})}
      </ul>
      <div class="ls-live" role="status" aria-live="polite">${this.announcement}</div>`}});var X=e=>typeof e==`object`&&!!e&&!Array.isArray(e),Z=e=>typeof e==`string`&&e!==``?e:void 0,em=e=>e===1||e===-1?{sign:e}:{};function tm(e){let t=[],n=Array.isArray(e.evidence)?e.evidence:[];for(let e of n){let n=X(e)?Z(e.entity_id):void 0;n!==void 0&&t.push({entity_id:n,role:Z(e.role)??`evidence`})}let r=e.flow,i=X(r)?Z(r.entity_id):void 0;X(r)&&i!==void 0&&t.push({entity_id:i,...em(r.sign),role:`flow`});let a=e.battery;if(X(a)){let e=Z(a.soc_entity),n=Z(a.voltage_entity),r=Z(a.power_entity);e!==void 0&&t.push({entity_id:e,role:`soc`}),n!==void 0&&t.push({entity_id:n,role:`voltage`}),r!==void 0&&t.push({entity_id:r,...em(a.power_sign),role:`power`})}let o=Array.isArray(e.solar_entities)?e.solar_entities:[];for(let e of o)typeof e==`string`&&e!==``&&t.push({entity_id:e,role:`solar`});return t}function nm(e){let t=[];for(let n of[`input_present`,`position`]){let r=e[n],i=X(r)?Z(r.entity_id):void 0;i!==void 0&&t.push({entity_id:i,role:n})}return t}function rm(e,t,n,r,i){let a=e=>new Intl.NumberFormat(i,{useGrouping:!1}).format(e);if(e===`options`){let e=t.margin_w;return typeof e==`number`?`${a(e)} W`:``}if(e===`source`)return`${Z(t.kind)??``} · ${r(`admin.settings.sensors`,{count:a(tm(t).length)})}`;if(e===`input_group`)return r(`admin.settings.members`,{count:a(Array.isArray(t.members)?t.members.length:0)});if(e===`tier`){let e=typeof t.level==`number`?a(t.level):``,i=Array.isArray(t.allowed_sources)?t.allowed_sources.map(e=>n.tier_sources.find(t=>t.id===e)?.name??String(e)):[];return[r(`admin.tier.level`,{level:e}),i.join(`, `)].filter(e=>e!==``).join(` · `)}let o=X(t.action)?Z(t.action.kind):void 0;return[Z(t.entity_id),o].filter(e=>e!==void 0).join(` · `)}var im=`/config/integrations/integration/load_shedder`,Q=e=>typeof e==`string`?e:``;function am(e,t,n){let r={};for(let[n,i]of Object.entries(e.draft.working.loads))n!==t&&!e.draft.removed.has(n)&&Q(i.entity_id)!==``&&(r[Q(i.entity_id)]=Q(i.name)||Q(i.entity_id));let i={ctx:e.ctx,draft:e.draft,item:n,id:t,hass:e.hass,t:e.t,lang:e.lang,usedBy:r,resetKey:e.resetKey},a=e.suggestions[t];return a!==void 0&&(i.suggestion=a),i}function om(e,t,n,r){let i=tf(t,r);return t!==`load`||n in e.draft.stored.loads||!B(r.entity_id)?i:{...i,fields:i.fields.filter(e=>e.key===`entity_id`||e.key===`tier_id`),special:[]}}function sm(e,t,n=!1){return y`<span class="ls-badge ${n?`ls-problem`:``}">${T(e)}${t}</span>`}function cm(e,t,n){let{t:r}=e,i=e.menuFor===t;return y`<button
      type="button"
      class="ls-menu-trigger"
      aria-haspopup="true"
      aria-expanded=${i?`true`:`false`}
      aria-label=${r(`admin.settings.row_menu`)}
      @click=${()=>i?e.closeMenu(t):e.openMenu(t)}
    >
      ⋮
    </button>
    ${i?y`<div
            class="ls-menu"
            @keydown=${n=>{n.key===`Escape`&&(n.stopPropagation(),e.closeMenu(t))}}
          >
            <button type="button" data-action="remove" @click=${()=>e.onRemove(t)}>
              ${r(`admin.settings.remove`)}
            </button>
            <button type="button" data-action="revert" @click=${()=>e.onRevert(t)}>
              ${r(`admin.settings.revert`)}
            </button>
            ${n?x:lm(e)}
          </div>`:x}`}function lm(e){return y`<a data-action="open-in-ha" href=${im} @click=${e.leave}
    >${e.t(`admin.settings.open_in_ha`)}</a
  >`}function um(e,t,n,r,i){let{t:a,draft:o}=e,s=n in o.added,c=o.removed.has(n),l=e.openRows.has(n)&&!c,u=Object.keys(e.errors[n]??{}).length,d=Q(r.name)||(t===`options`?a(`admin.settings.section.options`):Q(r.entity_id))||a(t===`tier`?`admin.settings.new_tier`:`admin.settings.new_load`);return y`<div class="ls-item ${c?`ls-removed`:``}" data-row=${n}>
    <div class="ls-row">
      <button
        type="button"
        class="ls-row-toggle"
        aria-expanded=${l?`true`:`false`}
        @click=${()=>e.toggle(n)}
      >
        <strong><bdi>${d}</bdi></strong>
        <span class="ls-secondary"><bdi>${rm(t,r,e.ctx,a,e.lang)}</bdi></span>
      </button>
      ${i.has(n)&&!c?sm(`mdi:pencil`,a(`admin.settings.changed`)):x}
      ${u===0?x:sm(`mdi:alert-circle-outline`,a(u===1?`admin.settings.problem`:`admin.settings.problems`,{count:u}),!0)}
      ${c?sm(`mdi:close-circle`,a(`admin.settings.will_be_removed`)):x}
      ${c&&n in o.removalSets?y`<button type="button" data-action="undo" @click=${()=>e.onUndo(n)}>
              ${a(`admin.settings.undo`)}
            </button>`:x}
      ${t===`options`||c?x:cm(e,n,s)}
    </div>
    ${e.resetNotices.has(n)?y`<div class="ls-notice" role="status">${a(`admin.settings.action_reset`)}</div>`:x}
    ${e.failedRows.has(n)?y`<div class="ls-notice" role="status">${a(`admin.settings.suggest_failed`)}</div>`:x}
    ${l?y`<ls-admin-item-editor
            .fields=${om(e,t,n,r)}
            .env=${am(e,n,r)}
            .errors=${e.errors[n]??{}}
            .resetKey=${e.resetKey}
          ></ls-admin-item-editor>`:x}
  </div>`}function dm(e,t,n,r){let{t:i}=e,a=t===`source`?tm(r):nm(r),o=Object.keys(e.errors[n]??{}).length;return y`<div class="ls-item" data-row=${n}>
    <div class="ls-row">
      <div class="ls-grow">
        <strong><bdi>${Q(r.name)||n}</bdi></strong>
        <div class="ls-secondary"><bdi>${rm(t,r,e.ctx,i,e.lang)}</bdi></div>
      </div>
      ${o===0?x:sm(`mdi:alert-circle-outline`,i(o===1?`admin.settings.problem`:`admin.settings.problems`,{count:o}),!0)}
      ${lm(e)}
    </div>
    <ls-admin-live-value .hass=${e.hass} .entities=${a} .t=${i}></ls-admin-live-value>
  </div>`}var eh=e=>typeof e?.level==`number`?e.level:0,th=e=>typeof e?.order==`number`?e.order:0,$=e=>typeof e==`string`?e:``;D(`ls-admin-settings`,class extends w{static{this.properties={hass:{attribute:!1},entryId:{attribute:!1},draft:{attribute:!1},ctx:{attribute:!1},errors:{attribute:!1},narrow:{type:Boolean},resetKey:{attribute:!1},t:{attribute:!1},lang:{attribute:!1},openRows:{state:!0},menuFor:{state:!0},promptTier:{state:!0},suggestions:{state:!0},resetNotices:{state:!0},failedRows:{state:!0}}}static{this.styles=[...O,o`
      .ls-rows {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ls-gap);
      }
      .ls-rows.ls-narrow {
        grid-template-columns: minmax(0, 1fr);
      }
      .ls-item {
        position: relative;
      }
      .ls-row-toggle {
        flex: 1 1 12ch;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        text-align: start;
        border: none;
        background: none;
        color: inherit;
        font: inherit;
        min-block-size: 48px;
        cursor: pointer;
      }
      .ls-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding-inline: 8px;
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        font-size: 0.875rem;
      }
      .ls-badge.ls-problem {
        color: var(--ls-error);
        border-color: var(--ls-error);
        font-weight: 600;
      }
      .ls-removed .ls-row-toggle {
        text-decoration: line-through;
      }
      .ls-menu {
        position: absolute;
        inset-inline-end: 0;
        z-index: 2;
        padding: 4px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-menu button,
      .ls-menu a {
        display: flex;
        align-items: center;
        inline-size: 100%;
        min-block-size: 48px;
        padding-inline: 8px;
        box-sizing: border-box;
        color: inherit;
        text-decoration: none;
      }
      .ls-menu-trigger {
        min-inline-size: 48px;
      }
      .ls-notice {
        margin-block: 4px;
        color: var(--ls-warning);
        font-weight: 600;
      }
    `]}constructor(){super(),this.pending=new Set,this.requested=new Map,this.nameOf=e=>this.hass===void 0?e:so(this.hass,e),this.errors={},this.narrow=!1,this.t=e=>e,this.lang=`en`,this.openRows=new Set,this.suggestions={},this.resetNotices=new Set,this.failedRows=new Set}commit(e){this.draft=e,E(this,`ls-draft-change`,{draft:e})}withValue(e,t,n){let{working:r}=this.draft,i=e===`options`?`options`:e in r.tiers?`tiers`:e in r.loads?`loads`:void 0;if(i===void 0)return;if(i===`options`)return{...this.draft,working:{...r,options:H(r.options,t,n)}};let a=r[i];return{...this.draft,working:{...r,[i]:{...a,[e]:H(a[e],t,n)}}}}onItemChange(e){e.stopPropagation();let{id:t,key:n,value:r}=e.detail,i=this.withValue(t,n,r);i!==void 0&&(this.commit(i),n===`entity_id`&&t in i.working.loads&&(this.setFailed(t,!1),typeof r==`string`&&r!==``?this.pickTarget(t,r):this.requested.delete(t)))}onFocusOut(e){let t=e.composedPath(),n=this.t(`admin.field.load.name`);if(!t.some(e=>e instanceof HTMLElement&&e.localName===`ls-admin-field`&&e.label===n))return;let r=t.find(e=>e instanceof HTMLElement&&e.dataset.row!==void 0)?.dataset.row??``,i=this.draft.working.loads[r];if(i===void 0||!B(i.name)||B(i.entity_id))return;let a=this.withValue(r,`name`,this.nameOf($(i.entity_id)));a!==void 0&&this.commit(a)}stagedEntities(e){let{working:t,stored:n,added:r,removed:i}=this.draft;return Object.entries(t.loads).filter(([t,a])=>t!==e&&!i.has(t)&&(t in r||!ru(a,n.loads[t]))).map(([,e])=>$(e.entity_id)).filter(e=>e!==``)}async ask(e,t){let n=this.draft.working.loads[e],r={entity_id:t,staged_entities:this.stagedEntities(e)};typeof n?.tier_id==`string`&&(r.tier_id=n.tier_id),e in this.draft.added||(r.load_id=e),this.requested.set(e,t);try{let n=await sc(this.hass,this.entryId,r);return this.draft.working.loads[e]?.entity_id===t&&this.requested.get(e)===t?n:void 0}catch{this.requested.get(e)===t&&this.setFailed(e,!0)}}setFailed(e,t){if(this.failedRows.has(e)===t)return;let n=new Set(this.failedRows);t?n.add(e):n.delete(e),this.failedRows=n}async fetchKinds(e,t){let n=await this.ask(e,t);n!==void 0&&(this.suggestions={...this.suggestions,[e]:n})}async pickTarget(e,t){let n=await this.ask(e,t);if(n===void 0||!(e in this.draft.working.loads))return;let{draft:r,actionReset:i}=tp(this.draft,e,n,{isNew:e in this.draft.added});this.suggestions={...this.suggestions,[e]:n};let a=new Set(this.resetNotices);i?a.add(e):a.delete(e),this.resetNotices=a,this.commit(r)}onItemPending(e){e.stopPropagation();let{id:t,key:n,pending:r}=e.detail;r?this.pending.add(`${t}:${n}`):this.pending.delete(`${t}:${n}`),E(this,`ls-item-pending`,{id:t,key:n,pending:r})}clearPending(e){for(let t of[...this.pending]){let n=t.indexOf(`:`),r=t.slice(0,n);(e===`all`||e.includes(r))&&(this.pending.delete(t),E(this,`ls-item-pending`,{id:r,key:t.slice(n+1),pending:!1}))}}close(e){this.clearPending(e);let t=new Set(this.openRows);for(let n of e)t.delete(n);this.openRows=t}willUpdate(e){e.has(`resetKey`)&&e.get(`resetKey`)!==void 0&&(this.clearPending(`all`),this.suggestions={},this.requested.clear(),this.resetNotices=new Set,this.failedRows=new Set)}focusRow(e){this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-row="${e}"] [data-action="undo"], [data-row="${e}"] .ls-menu-trigger`)?.focus())}closeMenu(e){this.menuFor=void 0,this.focusRow(e)}updated(e){e.has(`menuFor`)&&this.menuFor!==void 0&&this.renderRoot.querySelector(`.ls-menu button`)?.focus();for(let e of this.openRows){let t=$(this.draft.working.loads[e]?.entity_id);t!==``&&this.requested.get(e)!==t&&this.fetchKinds(e,t)}}toggle(e){if(this.openRows.has(e))return this.close([e]);this.draft.removed.has(e)||(this.openRows=new Set(this.openRows).add(e))}removeById(e,t){let n=ap(this.draft,e,t);this.close([e,...n.removalSets[e]?.removed??[]]),this.commit(n)}onRemove(e){this.menuFor=void 0,e in this.draft.working.tiers&&ip(this.draft,e).length>0?this.promptTier=e:(this.removeById(e),this.focusRow(e))}onPlan(e){e.stopPropagation();let t=this.promptTier;this.promptTier=void 0,t!==void 0&&(this.removeById(t,e.detail.plan),this.focusRow(t))}onRevert(e){this.menuFor=void 0,this.close([e]),this.commit(sp(this.draft,e)),this.focusRow(e)}rowHost(){return{hass:this.hass,draft:this.draft,ctx:this.ctx,errors:this.errors,resetKey:this.resetKey,t:this.t,lang:this.lang,openRows:this.openRows,menuFor:this.menuFor,resetNotices:this.resetNotices,failedRows:this.failedRows,suggestions:this.suggestions,toggle:e=>this.toggle(e),openMenu:e=>this.menuFor=e,closeMenu:e=>this.closeMenu(e),onRemove:e=>this.onRemove(e),onRevert:e=>this.onRevert(e),onUndo:e=>this.onUndo(e),leave:e=>this.leave(e)}}onUndo(e){this.commit(op(this.draft,e))}add(e){if(e===`tier`){let[e,t]=uf(this.draft,this.ctx);return this.openRows=new Set(this.openRows).add(t),this.commit(e)}let t=this.tierIds().find(e=>!this.draft.removed.has(e));if(t===void 0)return;let[n,r]=df(this.draft,t);this.openRows=new Set(this.openRows).add(r),this.commit(n)}async showFirstProblem(){let e=[...this.renderRoot.querySelectorAll(`[data-row]`)].find(e=>Object.keys(this.errors[e.dataset.row??``]??{}).length>0)?.dataset.row;if(e===void 0)return;!this.openRows.has(e)&&!this.draft.removed.has(e)&&(this.openRows=new Set(this.openRows).add(e)),await this.updateComplete;let t=this.renderRoot.querySelector(`[data-row="${e}"]`),n=t?.querySelector(`.ls-row-toggle, a[data-action=open-in-ha]`)??null;n===null&&t!=null&&(t.tabIndex=-1,n=t),n?.scrollIntoView?.({block:`center`}),n?.focus()}leave(e){e.preventDefault(),this.menuFor=void 0,E(this,`ls-leave`,{href:im})}tierIds(){return Object.keys(this.draft.working.tiers).sort((e,t)=>eh(this.draft.working.tiers[e])-eh(this.draft.working.tiers[t]))}renderLoads(e){let{loads:t,tiers:n}=this.draft.working,r=new Map;for(let e of Object.keys(t)){let n=$(t[e]?.tier_id);r.set(n,[...r.get(n)??[],e])}let i=[...this.tierIds().filter(e=>r.has(e)),...[...r.keys()].filter(e=>!(e in n))],a=[];for(let e of i){let i=e in n?`${eh(n[e])} · ${$(n[e]?.name)||e}`:this.t(`admin.load.tier_missing`);a.push({key:`h:${e}`,heading:i});let o=(r.get(e)??[]).sort((e,n)=>th(t[e])-th(t[n]));for(let e of o)a.push({key:`r:${e}`,id:e})}return y`${j(a,e=>e.key,n=>n.id===void 0?y`<h4>${n.heading}</h4>`:um(this.rowHost(),`load`,n.id,t[n.id],e))}`}render(){if(this.draft===void 0||this.ctx===void 0)return x;let{t:e,draft:t}=this,n=uu(t,(e,t)=>nf(e,t,this.ctx),this.nameOf),r=new Set(n.items.map(e=>e.id));n.options!==void 0&&r.add(`options`);let i=`ls-rows ${this.narrow?`ls-narrow`:``}`,a=this.promptTier,o=a===void 0?``:$(t.working.tiers[a]?.name)||a;return y`<div
      @ls-item-change=${this.onItemChange}
      @ls-item-pending=${this.onItemPending}
      @ls-remove-plan=${this.onPlan}
      @ls-cancel=${e=>{e.stopPropagation();let t=this.promptTier;this.promptTier=void 0,t!==void 0&&this.focusRow(t)}}
      @ls-draft-change=${e=>this.draft=e.detail.draft}
      @focusout=${this.onFocusOut}
    >
      <section class="ls-section" data-section="options">
        <h3>${e(`admin.settings.section.options`)}</h3>
        ${um(this.rowHost(),`options`,`options`,t.working.options,r)}
      </section>
      <section class="ls-section" data-section="sources">
        <h3>${e(`admin.settings.section.sources`)}</h3>
        <p class="ls-secondary">${e(`admin.settings.read_only_note`)}</p>
        <div class=${i}>
          ${j(Object.entries(t.stored.sources),([e])=>e,([e,t])=>dm(this.rowHost(),`source`,e,t))}
        </div>
      </section>
      <section class="ls-section" data-section="input_groups">
        <h3>${e(`admin.settings.section.input_groups`)}</h3>
        <div class=${i}>
          ${j(Object.entries(t.stored.input_groups),([e])=>e,([e,t])=>dm(this.rowHost(),`input_group`,e,t))}
        </div>
      </section>
      <section class="ls-section" data-section="tiers">
        <h3>${e(`admin.settings.section.tiers`)}</h3>
        ${a===void 0?x:y`<ls-admin-remove-prompt
                open
                .tierName=${o}
                .loadNames=${ip(t,a).map(e=>$(t.working.loads[e]?.name)||e)}
                .targets=${this.tierIds().filter(e=>e!==a&&!t.removed.has(e)).map(e=>({id:e,label:$(t.working.tiers[e]?.name)||e}))}
                .t=${e}
              ></ls-admin-remove-prompt>`}
        <ls-admin-tier-list .draft=${t} .t=${e}>
          ${j(this.tierIds(),e=>e,e=>y`<div slot=${e}>
                ${um(this.rowHost(),`tier`,e,t.working.tiers[e],r)}
              </div>`)}
        </ls-admin-tier-list>
        <button type="button" data-action="add-tier" @click=${()=>this.add(`tier`)}>
          ${e(`admin.settings.add_tier`)}
        </button>
      </section>
      <section class="ls-section" data-section="loads">
        <h3>${e(`admin.settings.section.loads`)}</h3>
        ${this.renderLoads(r)}
        <button
          type="button"
          data-action="add-load"
          ?disabled=${this.tierIds().every(e=>t.removed.has(e))}
          @click=${()=>this.add(`load`)}
        >
          ${e(`admin.settings.add_load`)}
        </button>
      </section>
    </div>`}});var nh=1e3,rh=5e3,ih=5e3,ah={items:[]},oh=e=>`load_shedder.admin.draft.${e}`,sh=e=>Object.values(e).some(e=>Object.keys(e).length>0),ch=class{constructor(e,t){this.host=e,this.deps=t,this.errors={},this.earlierErrors=!1,this.pending=new Set,this.validating=!1,this.saving=!1,this.notice=`none`,this.conflictNames=[],this.entryState=null,this.confirmRemovals=[],this.generation=0,this.entryId=``,this.baseErrors={},this.conflicted=!1,this.refetching=!1,this.silentFetching=!1,this.seq=0,this.epoch=0,this.session=0}get ctx(){return this.latestContext??this.config?.context}get count(){let e=this.draft;if(e===void 0)return 0;let t=this.changesOf(e);return t.items.length+(t.options===void 0?0:1)}get dirty(){return this.count>0}get busy(){return this.saving||this.refetching}get reloading(){return this.refetching}get inConflict(){return this.conflicted}get canSave(){return this.dirty&&!sh(this.errors)&&this.pending.size===0&&!this.conflicted&&!this.busy}async open(e){await this.start(e,!0)}async start(e,t){e!==this.entryId&&(this.config=void 0,this.draft=void 0,this.latestContext=void 0,this.errors={},this.baseErrors={},this.earlierErrors=!1,this.pending=new Set,this.entryState=null),this.entryId=e,this.session++,this.stopTimers(),this.invalidate(),this.conflicted=!1,this.saving=!1,this.refetching=!1,this.offered=void 0,this.confirmRemovals=[],this.notice=`none`,await this.load(this.session,t)}close(){this.session++,this.stopTimers(),this.invalidate(),this.saving=!1,this.refetching=!1}async load(e,t){let n;try{n=await rc(this.deps.hass(),this.entryId)}catch(n){if(e!==this.session)return;let r=lc(n)===`not_found`;if(!r&&t)throw n;this.notice=r?`not_loaded`:`load_failed`,this.host.requestUpdate(),this.retry=this.deps.setTimeout(()=>void this.load(e,!1),r?nh:ih);return}e===this.session&&(this.adopt(n),this.offerRestore(n),this.host.requestUpdate(),await this.validateEarlier())}offerRestore(e){let t=oh(this.entryId),n=null;try{n=this.deps.storage.getItem(t)}catch{return}let r=up(e,n);r===null?n!==null&&this.forgetStored():`draft`in r?(this.offered=r.draft,this.notice=`restore`):(this.forgetStored(),this.notice=`restore_stale`)}adopt(e){let t=this.config?.revision===e.revision&&(this.notice===`restore`||this.notice===`save_failed`)?this.notice:`none`;t!==`restore`&&(this.offered=void 0),this.config=e,this.latestContext=void 0,this.replaceDraft(nu(e)),this.errors={},this.baseErrors={},this.earlierErrors=!1,this.conflicted=!1,this.conflictNames=[],this.entryState=null,this.notice=t}replaceDraft(e){this.draft=e,this.generation++,this.pending.clear()}async validateEarlier(){let e=this.epoch,t=this.session;try{let n=await ic(this.deps.hass(),this.entryId,ah);if(e!==this.epoch||t!==this.session)return;this.baseErrors=n.errors,this.earlierErrors=sh(n.errors),this.latestContext=n.context,this.clearNotLoaded(),this.count===0&&(this.errors=this.baseErrors)}catch(n){if(e!==this.epoch||t!==this.session)return;lc(n)===`not_found`&&(this.notice=`not_loaded`)}this.host.requestUpdate()}update(e){this.busy||(this.draft=e,this.notice===`restore`&&(this.offered=void 0,this.notice=`none`),this.persist(e),this.scheduleValidate(),this.host.requestUpdate(),this.conflicted&&this.count===0&&this.reload())}scheduleValidate(){this.cancelDebounce(),this.count===0?(this.seq++,this.validating=!1,this.errors=this.baseErrors):this.debounce=this.deps.setTimeout(()=>void this.runValidate(),500)}async runValidate(){this.debounce=void 0;let e=this.draft;if(e===void 0)return;let t=this.changesOf(e);if(t.items.length===0&&t.options===void 0){this.validating=!1,this.errors=this.baseErrors,this.host.requestUpdate();return}let n=++this.seq,r=this.session;this.validating=!0,this.host.requestUpdate();try{let e=await ic(this.deps.hass(),this.entryId,t);if(n!==this.seq||r!==this.session)return;this.errors=e.errors,this.latestContext=e.context,this.clearNotLoaded()}catch(e){if(n!==this.seq||r!==this.session)return;lc(e)===`not_found`&&(this.notice=`not_loaded`)}this.validating=!1,this.host.requestUpdate()}clearNotLoaded(){this.notice===`not_loaded`&&(this.notice=`none`)}invalidate(){this.seq++,this.epoch++,this.validating=!1,this.cancelDebounce()}cancelDebounce(){this.debounce!==void 0&&this.deps.clearTimeout(this.debounce),this.debounce=void 0}stopTimers(){this.retry!==void 0&&this.deps.clearTimeout(this.retry),this.retry=void 0}setPending(e,t){t?this.pending.add(e):this.pending.delete(e),this.host.requestUpdate()}changesOf(e){let t=this.ctx;return uu(e,(n,r)=>nf(n,r,t??e.stored.context),e=>so(this.deps.hass(),e))}persist(e){try{this.count>0?this.deps.storage.setItem(oh(this.entryId),lp(e)):this.deps.storage.removeItem(oh(this.entryId))}catch{}}forgetStored(){try{this.deps.storage.removeItem(oh(this.entryId))}catch{}}namesOf(e,t){let n=[];for(let r of t.items){if(r.op===`add`){n.push(String(r.data.name??r.id));continue}let t=e.working.tiers[r.id]??e.working.loads[r.id],i=e.stored.tiers[r.id]??e.stored.loads[r.id],a=r.op===`remove`?i?.name:t?.name;n.push(typeof a==`string`&&a!==``?a:r.id)}return n}requestSave(){let e=this.draft;if(e===void 0||!this.canSave)return;let t=this.changesOf(e).items.filter(e=>e.op===`remove`);t.length===0?this.save():(this.confirmRemovals=this.namesOf(e,{items:t}),this.host.requestUpdate())}cancelRemovals(){this.confirmRemovals=[],this.host.requestUpdate()}async save(){let e=this.draft,t=this.config;if(e===void 0||t===void 0||!this.canSave)return;this.confirmRemovals=[];let n=this.changesOf(e);this.invalidate(),this.saving=!0,this.host.requestUpdate();let r=this.session;try{let e=await ac(this.deps.hass(),this.entryId,n,t.revision);if(r!==this.session)return;if(this.saving=!1,e.saved){this.forgetStored(),this.draft=void 0,this.generation++,this.pending.clear(),this.notice=`none`,this.refetching=!0,this.host.requestUpdate(),await this.refetch(r,0);return}this.errors=e.errors}catch(t){if(r!==this.session)return;this.saving=!1;let i=lc(t);i===`conflict`?(this.conflicted=!0,this.conflictNames=this.namesOf(e,n),this.notice=`conflict`):this.notice=i===`not_found`?`not_loaded`:`save_failed`}this.host.requestUpdate()}async refetch(e,t){try{let t=await rc(this.deps.hass(),this.entryId);if(e!==this.session)return;this.refetching=!1,this.adopt(t),this.host.requestUpdate(),await this.validateEarlier();return}catch{if(e!==this.session)return}if(t<1e4)this.retry=this.deps.setTimeout(()=>void this.refetch(e,t+nh),nh);else{if(this.notice!==`not_back`){this.notice=`not_back`,this.host.requestUpdate();let t=await cc(this.deps.hass(),this.entryId);if(e!==this.session)return;this.entryState=t,this.host.requestUpdate()}this.retry=this.deps.setTimeout(()=>void this.refetch(e,t),rh)}}keepEditing(){this.notice===`conflict`&&(this.notice=`none`),this.host.requestUpdate()}async reload(){this.forgetStored(),this.draft=void 0,await this.start(this.entryId,!1)}discardAll(){this.draft!==void 0&&(this.conflicted?this.reload():(this.invalidate(),this.forgetStored(),this.offered=void 0,this.confirmRemovals=[],this.replaceDraft(cp(this.draft)),this.errors=this.baseErrors,this.notice!==`not_back`&&(this.notice=`none`),this.host.requestUpdate()))}onOverviewRevision(e){let t=this.config;if(t===void 0||e===t.revision||this.saving||this.refetching)return;if(this.dirty){if(this.conflicted)return;this.conflicted=!0,this.conflictNames=this.draft===void 0?[]:this.namesOf(this.draft,this.changesOf(this.draft)),this.notice=`conflict`,this.host.requestUpdate();return}if(this.silentFetching)return;this.silentFetching=!0;let n=this.session;rc(this.deps.hass(),this.entryId).then(e=>{if(!(n!==this.session||this.saving||this.refetching)){if(this.dirty)this.onOverviewRevision(e.revision);else return this.invalidate(),this.adopt(e),this.host.requestUpdate(),this.validateEarlier()}}).catch(()=>void 0).finally(()=>{this.silentFetching=!1})}acceptRestore(){let e=this.offered;e!==void 0&&(this.offered=void 0,this.notice=`none`,this.replaceDraft(e),this.scheduleValidate(),this.host.requestUpdate())}declineRestore(){this.offered=void 0,this.forgetStored(),(this.notice===`restore`||this.notice===`restore_stale`)&&(this.notice=`none`),this.host.requestUpdate()}},lh=1e3,uh=3e4,dh=3e4,eg=1e3,tg=5e3,ng=1e3;function rg(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,`-`).replace(/^-+|-+$/g,``)||`site`}function ig(e){let t=e=>String(e).padStart(2,`0`);return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}`}D(`load-shedder-admin-panel`,class extends w{static{this.properties={narrow:{type:Boolean},route:{attribute:!1},panel:{attribute:!1},_sites:{state:!0},_selected:{state:!0},_overview:{state:!0},_records:{state:!0},_tab:{state:!0},_removed:{state:!0},_missing:{state:!0},_lost:{state:!0},_build:{state:!0},_error:{state:!0},_pending:{state:!0},_settingsFailed:{state:!0}}}static{this.styles=[...O,o`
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
    `]}constructor(){super(),this.reload=()=>location.reload(),this._translator=ei(`en`),this._now=new Date,this._running=!1,this._generation=0,this._unsubs=[],this._attempt=0,this._settings=new ch(this,{hass:()=>this._hass,storage:window.sessionStorage,setTimeout:(e,t)=>setTimeout(e,t),clearTimeout:e=>clearTimeout(e)}),this._guarded=!1,this._onBeforeUnload=e=>{this._settings.dirty&&(e.preventDefault(),e.returnValue=``)},this._onDisconnected=()=>{this._running&&(this._lost=!0)},this._onReady=()=>{let e=this._hass,t=this._selected;this._running&&e!==void 0&&(this._readBuild(e),t!==void 0&&this._open(e,t))},this.narrow=!1,this._sites=void 0,this._selected=void 0,this._overview=void 0,this._records=[],this._tab=`overview`,this._removed=!1,this._missing=!1,this._lost=!1,this._build=``,this._error=void 0,this._pending=void 0,this._settingsFailed=!1}set hass(e){this._hass?.language!==e.language&&(this._translator=ei(e.language)),this._hass=e,this._start(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),this._start()}disconnectedCallback(){super.disconnectedCallback(),this._stop()}_start(){let e=this._hass;if(this._running||e===void 0||!this.isConnected||e.user?.is_admin===!1)return;this._running=!0,this._listening=e.connection,this._listening?.addEventListener?.(`disconnected`,this._onDisconnected),this._listening?.addEventListener?.(`ready`,this._onReady),this._clock=setInterval(()=>{this._now=new Date,this.requestUpdate()},dh),this._readBuild(e);let t=this._generation;ds(e).then(e=>{if(t!==this._generation||!this._running)return;this._sites=[...e].sort((e,t)=>e.name.localeCompare(t.name));let n=new URLSearchParams(location.search).get(`config_entry`),r=this._sites.find(e=>e.entry_id===n);this._missing=n!==null&&r===void 0&&this._sites.length>0;let i=r??this._sites[0];i!==void 0&&this._select(i.entry_id)},e=>{t===this._generation&&(this._sites=[],this._error=li(e))})}_stop(){this._running=!1,this._generation+=1,this._listening?.removeEventListener?.(`disconnected`,this._onDisconnected),this._listening?.removeEventListener?.(`ready`,this._onReady),this._listening=void 0,this._clock!==void 0&&clearInterval(this._clock),this._clock=void 0,this._closeSubscriptions(),this._attempt=0,this._closeSettings(),this._syncGuard()}_closeSettings(){this._settingsRetry!==void 0&&clearTimeout(this._settingsRetry),this._settingsRetry=void 0,this._settingsFor=void 0,this._settingsFailed=!1,this._settings.close()}_openSettings(e){this._settingsFor!==e&&this._hass!==void 0&&(this._settingsFor=e,this._settings.open(e).then(()=>{this._settingsFor===e&&(this._settingsFailed=!1)},()=>{this._settingsFor===e&&(this._settingsFor=void 0,this._settingsFailed=!0,this._settingsRetry=setTimeout(()=>{this._settingsRetry=void 0,this._running&&this._selected===e&&this._openSettings(e)},tg))}))}_syncGuard(){let e=this._running&&this._settings.dirty;e!==this._guarded&&(this._guarded=e,e?window.addEventListener(`beforeunload`,this._onBeforeUnload):window.removeEventListener(`beforeunload`,this._onBeforeUnload))}updated(){this._syncGuard()}_closeSubscriptions(){this._retry!==void 0&&clearTimeout(this._retry),this._retry=void 0;let e=this._unsubs;this._unsubs=[];for(let t of e)try{Promise.resolve(t()).catch(()=>void 0)}catch{}}_select(e){let t=this._hass;this._selected=e,this._overview=void 0,this._records=[],this._removed=!1,this._pending=void 0,this._closeSettings(),this._tab===`settings`&&this._openSettings(e),t!==void 0&&this._open(t,e)}_open(e,t){this._closeSubscriptions();let n=++this._generation;this._attempt=0,this._connect(e,t,n)}_connect(e,t,n){let r=()=>n===this._generation;this._records=[],Promise.allSettled([ec(e,t,e=>{r()&&this._onOverview(e)}),tc(e,t,e=>{r()&&this._onTrace(e)})]).then(i=>{let a=i.flatMap(e=>e.status===`fulfilled`?[e.value]:[]);if(!r()){for(let e of a)e();return}if(a.length===i.length){this._unsubs=a,this._attempt=0,this._lost=!1;return}for(let e of a)e();this._lost=!0;let o=Math.min(lh*2**this._attempt,uh);this._attempt+=1,this._retry=setTimeout(()=>{this._retry=void 0,r()&&this._connect(this._hass??e,t,n)},o)})}_readBuild(e){this._generation,ui(e).then(e=>{this._running&&typeof e?.build==`string`&&(this._build=e.build)},()=>void 0)}_onOverview(e){if(this._lost=!1,`removed`in e){this._removed=!0,this._overview=void 0;return}this._overview=e;let t=this._selected;typeof e.revision==`string`&&t!==void 0&&this._settingsFor===t&&this._settings.onOverviewRevision(e.revision)}_onTrace(e){if(this._lost=!1,e.removed===!0)return;let t=e.reset===!0?e.records:[...this._records,...e.records];this._records=t.length>ng?t.slice(-1e3):t}_siteName(){return this._overview?.name??this._sites?.find(e=>e.entry_id===this._selected)?.name??``}async _service(e,t,n){try{await this._hass?.callService(`load_shedder`,e,t,n,!1),this._error=void 0}catch(e){let t=li(e);this._error=t===``?this._translator.t(`common.error_generic`):this._translator.t(`common.error`,{message:t})}}_ask(e,t){this._trigger=t.currentTarget,this._pending=e}async _closeConfirm(){let e=this._trigger;this._pending=void 0,this._trigger=void 0,await this.updateComplete,e?.isConnected&&e.focus()}async _confirmed(){let e=this._pending,t=this._selected;if(e===void 0){if(this._settings.confirmRemovals.length===0)return;await this._closeConfirm(),await this._settings.save()}else if(t!==void 0)switch(await this._closeConfirm(),e.kind){case`release_all`:await this._service(`release_all`,{config_entry_id:t});return;case`monitor_only`:await this._service(`set_monitor_only`,{config_entry_id:t,enabled:e.enabled});return;case`switch`:this._settings.discardAll(),this._missing=!1,this._select(e.entry);return;case`discard`:this._settings.discardAll();return;case`leave`:sr(e.href)}}async _cancelled(){this._pending===void 0&&this._settings.cancelRemovals(),await this._closeConfirm()}_leave(e,t){t!==void 0&&(t.preventDefault(),this._trigger=t.currentTarget),this._settings.dirty?this._pending={kind:`leave`,href:e}:sr(e)}_onAction(e){let{action:t,entityId:n}=e.detail;this._service(t,{},{entity_id:n})}async _export(){let e=this._hass,t=this._selected;if(e!==void 0&&t!==void 0)try{let n=await nc(e,t),r=new Blob([JSON.stringify(n,null,2)],{type:`application/json`}),i=URL.createObjectURL(r),a=document.createElement(`a`);a.href=i,a.download=`load-shedder-${rg(this._siteName())}-${ig(new Date)}.json`,a.hidden=!0,document.body.append(a),a.click(),a.remove(),setTimeout(()=>URL.revokeObjectURL(i),eg),this._error=void 0}catch(e){this._error=this._translator.t(`admin.export.failed`,{message:li(e)})}}willUpdate(){this.setAttribute(`dir`,this._translator.dir)}_header(){let{t:e}=this._translator,t=this._sites??[];return y`<div class="ls-header">
      ${this.narrow?y`<button
              type="button"
              aria-label=${e(`panel.menu`)}
              @click=${()=>E(this,`hass-toggle-menu`,void 0)}
            >
              ${T(`mdi:menu`)}
            </button>`:x}
      <div class="ls-header-title">
        ${e(`admin.title`)}${this._siteName()===``?x:y` · ${this._siteName()}`}
      </div>
      ${t.length>1?y`<select
              aria-label=${e(`admin.site`)}
              @change=${e=>{let t=e.target;if(this._settings.dirty&&t.value!==this._selected){let n=t.value;t.value=this._selected??n,this._ask({kind:`switch`,entry:n},e)}else this._missing=!1,this._select(t.value)}}
            >
              ${t.map(e=>y`<option value=${e.entry_id} ?selected=${e.entry_id===this._selected}>${e.name}</option>`)}
            </select>`:x}
    </div>`}_banners(){let{t:e}=this._translator;return y`
      ${this._build!==``&&this._build!==`19cb21e51bab`?y`<ls-banner
              kind="warning"
              .text=${e(`banner.reload_needed`)}
              .actionLabel=${e(`banner.reload`)}
              @ls-banner-action=${()=>this.reload()}
            ></ls-banner>`:x}
      ${this._lost?y`<ls-banner kind="warning" .text=${e(`banner.connection_lost`)}></ls-banner>`:x}
      ${this._error===void 0?x:y`<ls-banner kind="warning" .text=${this._error}></ls-banner>`}
      ${this._removed?y`<ls-banner kind="warning" .text=${e(`admin.banner.removed`)}></ls-banner>`:x}
      ${this._missing?y`<ls-banner kind="warning" .text=${e(`admin.banner.site_not_loaded`)}></ls-banner>`:x}
      ${this._overview?.monitor_only===!0?y`<ls-banner kind="info" .text=${e(`admin.banner.monitor_only`)}></ls-banner>`:x}
    `}_statusLine(e){let{t,lang:n}=this._translator,r=(e,t)=>y`<span class="ls-state">${T(e)}<span>${t}</span></span>`;return y`<div class="ls-status">
      ${e.overload?r(`mdi:alert-circle-outline`,t(`admin.status.overload`)):r(`mdi:check-circle`,t(`admin.status.no_overload`))}
      ${r(`mdi:stairs-down`,t(`admin.status.shed_level`,{level:e.shed_level}))}
      ${e.paused_until===null||e.paused_until===void 0?x:r(`mdi:pause-circle`,t(`admin.status.paused_until`,{time:ai(e.paused_until,n)}))}
      ${e.release_active?r(`mdi:clock-outline`,t(`admin.status.release_active`)):x}
    </div>`}_toolbar(e){let{t}=this._translator,n=e.loads.some(e=>e.state===`shed`),r=e.monitor_only;return y`<div class="ls-toolbar">
      <button
        type="button"
        role="switch"
        aria-checked=${r?`true`:`false`}
        @click=${e=>this._ask({kind:`monitor_only`,enabled:!r},e)}
      >
        ${T(r?`mdi:toggle-switch`:`mdi:toggle-switch-off-outline`)}
        ${t(`admin.toolbar.monitor_only`)}: ${t(r?`admin.toolbar.on`:`admin.toolbar.off`)}
      </button>
      ${e.release_active?y`<button
              type="button"
              @click=${()=>void this._service(`cancel_release`,{config_entry_id:e.entry_id})}
            >
              ${T(`mdi:close-circle-outline`)} ${t(`admin.action.cancel_release`)}
            </button>`:y`<button
                type="button"
                ?disabled=${!n}
                @click=${e=>this._ask({kind:`release_all`},e)}
              >
                ${T(`mdi:power-plug`)} ${t(`admin.action.release_all`)}
              </button>
              ${n?x:y`<span class="ls-secondary">${t(`admin.release.none_shed`)}</span>`}`}
      <button type="button" @click=${()=>void this._export()}>
        ${T(`mdi:download`)} ${t(`admin.action.export`)}
      </button>
    </div>`}_confirm(){let{t:e}=this._translator,t=this._settings.confirmRemovals,n=this._pending??(t.length>0?{kind:`remove`}:void 0),r=``,i=``;switch(n?.kind){case void 0:break;case`release_all`:r=e(`admin.action.release_all`),i=e(`admin.confirm.release_all`);break;case`monitor_only`:r=e(n.enabled?`admin.action.monitor_only_on`:`admin.action.monitor_only_off`),i=e(n.enabled?`admin.confirm.monitor_only_on`:`admin.confirm.monitor_only_off`);break;case`switch`:case`discard`:r=e(`admin.settings.discard`),i=e(`admin.settings.discard_confirm`);break;case`leave`:r=e(`admin.settings.open_in_ha`),i=e(`admin.settings.leave_confirm`);break;case`remove`:r=e(`admin.settings.remove`),i=`${e(`admin.settings.remove_warning`)} ${t.join(`, `)}`}return y`<ls-admin-confirm
      .open=${n!==void 0}
      .title=${r}
      .body=${i}
      .confirmLabel=${e(`admin.action.confirm`)}
      .cancelLabel=${e(`admin.action.cancel`)}
      @ls-confirm=${()=>void this._confirmed()}
      @ls-cancel=${()=>void this._cancelled()}
    ></ls-admin-confirm>`}_tabs(){let{t:e}=this._translator,t=(e,t)=>y`<button
        type="button"
        role="tab"
        aria-selected=${this._tab===e?`true`:`false`}
        @click=${()=>{this._tab=e,e===`settings`&&this._selected!==void 0&&this._openSettings(this._selected)}}
      >
        ${t}
      </button>`;return y`<div class="ls-tabs" role="tablist">
      ${t(`overview`,e(`admin.tab.overview`))} ${t(`trace`,e(`admin.tab.trace`))}
      ${t(`settings`,e(`admin.tab.settings`))}
    </div>`}_settingsBanners(){let{t:e}=this._translator,t=this._settings,n=e=>y`<ls-banner kind="warning" .text=${e}></ls-banner>`,r=t.entryState===null?`?`:t.entryState,i=`admin.settings.entry_state.${r}`,a=e(i)===i?r:e(i);return y`
      ${t.notice===`not_loaded`?n(e(`admin.settings.not_loaded`)):x}
      ${t.notice===`load_failed`||this._settingsFailed?n(e(`admin.settings.load_failed`)):x}
      ${t.earlierErrors?n(e(`admin.settings.earlier_problems`)):x}
      ${t.notice===`restore_stale`?n(e(`admin.settings.restore_stale`)):x}
      ${t.notice===`save_failed`?n(e(`admin.settings.save_failed`)):x}
      ${t.notice===`restore`?y`<div class="ls-banner" role="status">
              ${T(`mdi:information-outline`)}<span class="ls-grow">${e(`admin.settings.restore`)}</span>
              <button type="button" ?disabled=${t.busy} @click=${()=>t.acceptRestore()}>
                ${e(`admin.settings.restore_action`)}
              </button>
              <button type="button" ?disabled=${t.busy} @click=${()=>t.declineRestore()}>
                ${e(`admin.settings.discard`)}
              </button>
            </div>`:x}
      ${t.notice===`not_back`?y`${n(e(`admin.settings.not_back`,{state:a}))}
              <a href=${im} @click=${e=>this._leave(im,e)}>${e(`admin.settings.open_in_ha`)}</a>`:x}
    `}_settingsView(){let{t:e,lang:t}=this._translator,n=this._settings,r=this._selected,i=n.draft,a=n.ctx,o=Object.values(n.errors).reduce((e,t)=>e+Object.keys(t).length,0);return y`
      ${this._settingsBanners()}
      ${i===void 0&&r!==void 0&&n.notice===`none`&&!this._settingsFailed?y`<ls-banner
              kind="info"
              .text=${e(n.reloading?`admin.settings.reloading`:`admin.settings.loading`)}
            ></ls-banner>`:x}
      ${i===void 0||a===void 0||r===void 0||this._hass===void 0?x:y`<ls-admin-settings
              ?inert=${n.busy}
              .hass=${this._hass}
              .entryId=${r}
              .draft=${i}
              .ctx=${a}
              .errors=${n.errors}
              .narrow=${this.narrow}
              .t=${e}
              .lang=${t}
              .resetKey=${n.generation}
              @ls-draft-change=${e=>n.update(e.detail.draft)}
              @ls-item-pending=${e=>n.setPending(`${e.detail.id}:${e.detail.key}`,e.detail.pending)}
              @ls-leave=${e=>this._leave(e.detail.href)}
            ></ls-admin-settings>`}
      ${i!==void 0&&(n.dirty||n.inConflict)?y`<ls-admin-change-bar
              .count=${n.count}
              .problems=${o}
              .canSave=${n.canSave}
              .saving=${n.saving}
              .busy=${n.busy}
              .notice=${n.notice}
              .conflict=${n.inConflict}
              .conflictNames=${n.conflictNames}
              .narrow=${this.narrow}
              .t=${e}
              @ls-show-problems=${()=>void this.renderRoot.querySelector(`ls-admin-settings`)?.showFirstProblem()}
              @ls-discard=${e=>n.dirty?this._ask({kind:`discard`},e):n.discardAll()}
              @ls-save=${()=>n.requestSave()}
              @ls-reload=${()=>void n.reload()}
              @ls-keep-editing=${()=>n.keepEditing()}
            ></ls-admin-change-bar>`:x}
    `}_content(){let{t:e,lang:t}=this._translator,n=this._sites;if(n===void 0)return y`<ls-banner kind="info" .text=${e(`admin.sites_loading`)}></ls-banner>`;if(n.length===0)return y`<ls-banner kind="info" .text=${e(`admin.sites_empty`)}></ls-banner>`;let r=this._overview;return y`
      ${r===void 0?x:this._statusLine(r)}
      ${r===void 0?x:this._toolbar(r)} ${this._confirm()} ${this._tabs()}
      ${this._tab===`settings`?this._settingsView():this._tab===`overview`?r===void 0?x:y`<ls-admin-overview
                  .overview=${r}
                  .now=${this._now}
                  .t=${e}
                  .lang=${t}
                  @ls-admin-action=${e=>this._onAction(e)}
                ></ls-admin-overview>`:y`<ls-admin-trace .records=${this._records} .now=${this._now} .t=${e} .lang=${t}></ls-admin-trace>`}
    `}render(){if(this._hass===void 0)return x;let{t:e}=this._translator;if(this._hass.user?.is_admin===!1)return y`${this._header()}
        <div class="ls-body"><ls-banner kind="warning" .text=${e(`admin.not_admin`)}></ls-banner></div>`;try{return y`${this._header()}
        <div class="ls-body ls-container">${this._banners()} ${this._content()}</div>`}catch{return y`${this._header()}
        <div class="ls-body">
          <ls-banner kind="warning" .text=${e(`admin.banner.render_error`)}></ls-banner>
        </div>`}}});