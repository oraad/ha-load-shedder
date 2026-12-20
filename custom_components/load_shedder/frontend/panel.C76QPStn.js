var e=globalThis,t=e.ShadowRoot&&(e.ShadyCSS===void 0||e.ShadyCSS.nativeShadow)&&`adoptedStyleSheets`in Document.prototype&&`replace`in CSSStyleSheet.prototype,n=Symbol(),r=new WeakMap,i=class{constructor(e,t,r){if(this._$cssResult$=!0,r!==n)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,n=this.t;if(t&&e===void 0){let t=n!==void 0&&n.length===1;t&&(e=r.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),t&&r.set(n,e))}return e}toString(){return this.cssText}},a=e=>new i(typeof e==`string`?e:e+``,void 0,n),o=(e,...t)=>new i(e.length===1?e[0]:t.reduce((t,n,r)=>t+(e=>{if(!0===e._$cssResult$)return e.cssText;if(typeof e==`number`)return e;throw Error(`Value passed to 'css' function must be a 'css' function result: `+e+`. Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.`)})(n)+e[r+1],e[0]),e,n),s=(n,r)=>{if(t)n.adoptedStyleSheets=r.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let t of r){let r=document.createElement(`style`),i=e.litNonce;i!==void 0&&r.setAttribute(`nonce`,i),r.textContent=t.cssText,n.appendChild(r)}},c=t?e=>e:e=>e instanceof CSSStyleSheet?(e=>{let t=``;for(let n of e.cssRules)t+=n.cssText;return a(t)})(e):e,{is:l,defineProperty:u,getOwnPropertyDescriptor:d,getOwnPropertyNames:f,getOwnPropertySymbols:p,getPrototypeOf:ee}=Object,m=globalThis,te=m.trustedTypes,ne=te?te.emptyScript:``,re=m.reactiveElementPolyfillSupport,h=(e,t)=>e,g={toAttribute(e,t){switch(t){case Boolean:e=e?ne:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e)}return e},fromAttribute(e,t){let n=e;switch(t){case Boolean:n=e!==null;break;case Number:n=e===null?null:Number(e);break;case Object:case Array:try{n=JSON.parse(e)}catch{n=null}}return n}},_=(e,t)=>!l(e,t),ie={attribute:!0,type:String,converter:g,reflect:!1,useDefault:!1,hasChanged:_};Symbol.metadata??=Symbol(`metadata`),m.litPropertyMetadata??=new WeakMap;var v=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=ie){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&u(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:i}=d(this.prototype,e)??{get(){return this[t]},set(e){this[t]=e}};return{get:r,set(t){let a=r?.call(this);i?.call(this,t),this.requestUpdate(e,a,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??ie}static _$Ei(){if(this.hasOwnProperty(h(`elementProperties`)))return;let e=ee(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(h(`finalized`)))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(h(`properties`))){let e=this.properties,t=[...f(e),...p(e)];for(let n of t)this.createProperty(n,e[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[e,n]of t)this.elementProperties.set(e,n)}this._$Eh=new Map;for(let[e,t]of this.elementProperties){let n=this._$Eu(e,t);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let e of n)t.unshift(c(e))}else e!==void 0&&t.push(c(e));return t}static _$Eu(e,t){let n=t.attribute;return!1===n?void 0:typeof n==`string`?n:typeof e==`string`?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return s(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&!0===n.reflect){let i=(n.converter?.toAttribute===void 0?g:n.converter).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(r):this.setAttribute(r,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let e=n.getPropertyOptions(r),i=typeof e.converter==`function`?{fromAttribute:e.converter}:e.converter?.fromAttribute===void 0?g:e.converter;this._$Em=r;let a=i.fromAttribute(t,e.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(e,t,n,r=!1,i){if(e!==void 0){let a=this.constructor;if(!1===r&&(i=this[e]),n??=a.getPropertyOptions(e),!((n.hasChanged??_)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,n))))return;this.C(e,t,n)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:i},a){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,a??t??this[e]),!0!==i||a!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),!0===r&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[e,t]of this._$Ep)this[e]=t;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[t,n]of e){let{wrapped:e}=n,r=this[t];!0!==e||this._$AL.has(t)||r===void 0||this.C(t,void 0,n,r)}}let e=!1,t=this._$AL;try{(e=this.shouldUpdate(t))?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(t){throw e=!1,this._$EM(),t}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(e){}firstUpdated(e){}};v.elementStyles=[],v.shadowRootOptions={mode:`open`},v[h(`elementProperties`)]=new Map,v[h(`finalized`)]=new Map,re?.({ReactiveElement:v}),(m.reactiveElementVersions??=[]).push(`2.1.2`);var y=globalThis,b=e=>e,x=y.trustedTypes,S=x?x.createPolicy(`lit-html`,{createHTML:e=>e}):void 0,ae=`$lit$`,C=`lit$${Math.random().toFixed(9).slice(2)}$`,oe=`?`+C,se=`<${oe}>`,w=document,T=()=>w.createComment(``),E=e=>e===null||typeof e!=`object`&&typeof e!=`function`,D=Array.isArray,ce=e=>D(e)||typeof e?.[Symbol.iterator]==`function`,O=`[ 	
\f\r]`,k=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,le=/-->/g,A=/>/g,j=RegExp(`>|${O}(?:([^\\s"'>=/]+)(${O}*=${O}*(?:[^ 	
\r"'\`<>=]|("|')|))|$)`,`g`),M=/'/g,N=/"/g,P=/^(?:script|style|textarea|title)$/i,F=(e=>(t,...n)=>({_$litType$:e,strings:t,values:n}))(1),I=Symbol.for(`lit-noChange`),L=Symbol.for(`lit-nothing`),ue=new WeakMap,R=w.createTreeWalker(w,129);function z(e,t){if(!D(e)||!e.hasOwnProperty(`raw`))throw Error(`invalid template strings array`);return S===void 0?t:S.createHTML(t)}var de=(e,t)=>{let n=e.length-1,r=[],i,a=t===2?`<svg>`:t===3?`<math>`:``,o=k;for(let t=0;t<n;t++){let n=e[t],s,c,l=-1,u=0;for(;u<n.length&&(o.lastIndex=u,(c=o.exec(n))!==null);)u=o.lastIndex,o===k?c[1]===`!--`?o=le:c[1]===void 0?c[2]===void 0?c[3]!==void 0&&(o=j):(P.test(c[2])&&(i=RegExp(`</`+c[2],`g`)),o=j):o=A:o===j?c[0]===`>`?(o=i??k,l=-1):c[1]===void 0?l=-2:(l=o.lastIndex-c[2].length,s=c[1],o=c[3]===void 0?j:c[3]===`"`?N:M):o===N||o===M?o=j:o===le||o===A?o=k:(o=j,i=void 0);let d=o===j&&e[t+1].startsWith(`/>`)?` `:``;a+=o===k?n+se:l>=0?(r.push(s),n.slice(0,l)+ae+n.slice(l)+C+d):n+C+(l===-2?t:d)}return[z(e,a+(e[n]||`<?>`)+(t===2?`</svg>`:t===3?`</math>`:``)),r]},B=class e{constructor({strings:t,_$litType$:n},r){let i;this.parts=[];let a=0,o=0,s=t.length-1,c=this.parts,[l,u]=de(t,n);if(this.el=e.createElement(l,r),R.currentNode=this.el.content,n===2||n===3){let e=this.el.content.firstChild;e.replaceWith(...e.childNodes)}for(;(i=R.nextNode())!==null&&c.length<s;){if(i.nodeType===1){if(i.hasAttributes())for(let e of i.getAttributeNames())if(e.endsWith(ae)){let t=u[o++],n=i.getAttribute(e).split(C),r=/([.?@])?(.*)/.exec(t);c.push({type:1,index:a,name:r[2],strings:n,ctor:r[1]===`.`?tt:r[1]===`?`?nt:r[1]===`@`?rt:U}),i.removeAttribute(e)}else e.startsWith(C)&&(c.push({type:6,index:a}),i.removeAttribute(e));if(P.test(i.tagName)){let e=i.textContent.split(C),t=e.length-1;if(t>0){i.textContent=x?x.emptyScript:``;for(let n=0;n<t;n++)i.append(e[n],T()),R.nextNode(),c.push({type:2,index:++a});i.append(e[t],T())}}}else if(i.nodeType===8){if(i.data===oe)c.push({type:2,index:a});else{let e=-1;for(;(e=i.data.indexOf(C,e+1))!==-1;)c.push({type:7,index:a}),e+=C.length-1}}a++}}static createElement(e,t){let n=w.createElement(`template`);return n.innerHTML=e,n}};function V(e,t,n=e,r){if(t===I)return t;let i=r===void 0?n._$Cl:n._$Co?.[r],a=E(t)?void 0:t._$litDirective$;return i?.constructor!==a&&(i?._$AO?.(!1),a===void 0?i=void 0:(i=new a(e))._$AT(e,n,r),r===void 0?n._$Cl=i:(n._$Co??=[])[r]=i),i!==void 0&&(t=V(e,i._$AS(e,t.values),i,r)),t}var et=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??w).importNode(t,!0);R.currentNode=r;let i=R.nextNode(),a=0,o=0,s=n[0];for(;s!==void 0;){if(a===s.index){let t;s.type===2?t=new H(i,i.nextSibling,this,e):s.type===1?t=new s.ctor(i,s.name,s.strings,this,e):s.type===6&&(t=new it(i,this,e)),this._$AV.push(t),s=n[++o]}a!==s?.index&&(i=R.nextNode(),a++)}return R.currentNode=w,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings===void 0?n._$AI(e[t]):(n._$AI(e,n,t),t+=n.strings.length-2)),t++}},H=class e{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=L,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=V(this,e,t),E(e)?e===L||e==null||e===``?(this._$AH!==L&&this._$AR(),this._$AH=L):e!==this._$AH&&e!==I&&this._(e):e._$litType$===void 0?e.nodeType===void 0?ce(e)?this.k(e):this._(e):this.T(e):this.$(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==L&&E(this._$AH)?this._$AA.nextSibling.data=e:this.T(w.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n==`number`?this._$AC(e):(n.el===void 0&&(n.el=B.createElement(z(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let e=new et(r,this),n=e.u(this.options);e.p(t),this.T(n),this._$AH=e}}_$AC(e){let t=ue.get(e.strings);return t===void 0&&ue.set(e.strings,t=new B(e)),t}k(t){D(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,i=0;for(let a of t)i===n.length?n.push(r=new e(this.O(T()),this.O(T()),this,this.options)):r=n[i],r._$AI(a),i++;i<n.length&&(this._$AR(r&&r._$AB.nextSibling,i),n.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let t=b(e).nextSibling;b(e).remove(),e=t}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},U=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,i){this.type=1,this._$AH=L,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=i,n.length>2||n[0]!==``||n[1]!==``?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=L}_$AI(e,t=this,n,r){let i=this.strings,a=!1;if(i===void 0)e=V(this,e,t,0),(a=!E(e)||e!==this._$AH&&e!==I)&&(this._$AH=e);else{let r=e,o,s;for(e=i[0],o=0;o<i.length-1;o++)(s=V(this,r[n+o],t,o))===I&&(s=this._$AH[o]),a||=!E(s)||s!==this._$AH[o],s===L?e=L:e!==L&&(e+=(s??``)+i[o+1]),this._$AH[o]=s}a&&!r&&this.j(e)}j(e){e===L?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??``)}},tt=class extends U{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===L?void 0:e}},nt=class extends U{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==L)}},rt=class extends U{constructor(e,t,n,r,i){super(e,t,n,r,i),this.type=5}_$AI(e,t=this){if((e=V(this,e,t,0)??L)===I)return;let n=this._$AH,r=e===L&&n!==L||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==L&&(n===L||r);r&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH==`function`?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},it=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){V(this,e)}};(0,y.litHtmlPolyfillSupport)?.(B,H),(y.litHtmlVersions??=[]).push(`3.3.3`);var at=(e,t,n)=>{let r=n?.renderBefore??t,i=r._$litPart$;if(i===void 0){let e=n?.renderBefore??null;r._$litPart$=i=new H(t.insertBefore(T(),e),e,void 0,n??{})}return i._$AI(e),i},W=globalThis,G=class extends v{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=at(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return I}};G._$litElement$=!0,G.finalized=!0,W.litElementHydrateSupport?.({LitElement:G}),(0,W.litElementPolyfillSupport)?.({LitElement:G}),(W.litElementVersions??=[]).push(`4.2.2`);var ot={"power-plug":`🔌`,"power-plug-off":`⛔`,battery:`🔋`,"transmission-tower":`🗼`,flash:`⚡`,"solar-power":`☀`,"generator-stationary":`⚙`,"clock-outline":`🕒`,lock:`🔒`,"help-circle":`?`,"alert-circle-outline":`⚠`,"information-outline":`ℹ`,pause:`⏸`,play:`▶`,"check-circle":`✔`,"close-circle":`✖`},st=`•`;function K(e){return customElements.get(`ha-icon`)===void 0?F`<span class="ls-icon" aria-hidden="true">${ot[e.replace(/^mdi:/,``)]??st}</span>`:F`<ha-icon class="ls-icon" icon=${e.trim()===``?`mdi:help-circle`:e} aria-hidden="true"></ha-icon>`}var q=o`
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
  button[aria-pressed="true"],
  .ls-button[aria-pressed="true"] {
    background: var(--ls-accent);
    color: var(--ls-accent-text);
    border-color: var(--ls-accent);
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
`;function J(e,t,n){e.dispatchEvent(new CustomEvent(t,{detail:n,bubbles:!0,composed:!0}))}function Y(e,t){customElements.get(e)||customElements.define(e,t)}Y(`ls-banner`,class extends G{static{this.properties={kind:{type:String},text:{type:String}}}static{this.styles=q}constructor(){super(),this.kind=`info`,this.text=``}render(){return this.text===``?L:F`<div class="ls-banner" role="status">
      ${K(this.kind===`warning`?`mdi:alert-circle-outline`:`mdi:information-outline`)}<span class="ls-grow">${this.text}</span>
    </div>`}});var ct={idle:`mdi:generator-stationary`,start_requested:`mdi:clock-outline`,starting:`mdi:clock-outline`,running:`mdi:play`,cooldown:`mdi:pause`,failed:`mdi:close-circle`,unavailable:`mdi:alert-circle-outline`};Y(`ls-generator-controls`,class extends G{static{this.properties={generator:{attribute:!1},t:{attribute:!1}}}static{this.styles=q}constructor(){super(),this.t=e=>e}request(e){this.generator!==void 0&&J(this,`ls-generator-request`,{deviceId:this.generator.deviceId,kind:e})}render(){let e=this.generator;if(e===void 0)return L;let t=this.t,n=`generator.state.${e.state}`,r=t(n)===n?e.state:t(n);return F`
      <div class="ls-row">
        <span class="ls-grow">${e.name}</span>
        <span class="ls-state"
          >${K(ct[e.state]??`mdi:help-circle`)}<span>${r}</span></span
        >
      </div>
      ${e.mayStart?F`<div class="ls-row">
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
            </div>`:L}
    `}});function lt(e,t,n){let r={style:`unit`,unit:t,unitDisplay:`short`};try{return new Intl.NumberFormat(e,r).format(n)}catch{return new Intl.NumberFormat(`en`,r).format(n)}}function ut(e,t,n){if(e===void 0)return``;let r=Date.parse(e);if(Number.isNaN(r))return``;let i=(r-t.getTime())/1e3;if(!(i>0))return``;let a=Math.ceil(i/60),o=function(e){try{return new Intl.RelativeTimeFormat(e,{numeric:`always`,style:`short`})}catch{return new Intl.RelativeTimeFormat(`en`,{numeric:`always`,style:`short`})}}(n),s=Math.floor(a/60),c=a%60,l=e=>e.replace(/\.$/,``);return s===0?l(o.format(a,`minute`)):c===0?l(o.format(s,`hour`)):`${function(e){let t=e.formatToParts(1234567,`minute`),n=t.findIndex(e=>e.type===`integer`);return t.slice(0,Math.max(n,0)).map(e=>e.value).join(``)}(o)}${lt(n,`hour`,s)} ${lt(n,`minute`,c)}`}function dt(e,t){let n=Math.floor(e/60),r=e%60;return n===0?t(`duration.min`,{n:r}):r===0?t(`duration.hour`,{n}):t(`duration.hour_min`,{h:n,m:r})}function en(e,t){if(!e.startsWith(t))return;let n=e.slice(t.length),r=/^\d+$/.test(n)?Number(n):NaN;return r>0?r:void 0}function tn(e,t){if(e===`automatic`)return t(`override.automatic`);if(e===`keep_off`)return t(`override.keep_off`);let n=en(e,`keep_on_`);return n===void 0?e:t(`override.keep_on`,{duration:dt(n,t)})}function nn(e,t){if(e===`automatic`)return t(`pause.resume`);let n=en(e,`pause_`);return n===void 0?e:t(`pause.for`,{duration:dt(n,t)})}var rn={on:`mdi:power-plug`,shed:`mdi:power-plug-off`,restoring:`mdi:clock-outline`,override:`mdi:check-circle`,locked_out:`mdi:lock`,unmanaged:`mdi:information-outline`,undetermined:`mdi:help-circle`,unavailable:`mdi:alert-circle-outline`};function an(e,t){let n=new Date(e);try{return new Intl.DateTimeFormat(t,{timeStyle:`short`}).format(n)}catch{return new Intl.DateTimeFormat(`en`,{timeStyle:`short`}).format(n)}}Y(`ls-load-row`,class extends G{static{this.properties={load:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=q}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`}buttons(e){let t=e.override;return!e.available||t===void 0||!t.available?[]:t.options.filter(t=>!(e.state===`locked_out`&&t.startsWith(`keep_on_`)))}render(){let e=this.load;if(e===void 0)return L;let t=this.t,n=ut(e.etaIso,this.now,this.lang),r=this.buttons(e);return F`
      <div class="ls-row">
        <span class="ls-grow"><strong>${e.name}</strong></span>
        <span class="ls-state ls-state-${e.state}"
          >${K(rn[e.state]??`mdi:help-circle`)}<span>${t(`state.${e.state}`)}</span></span
        >
      </div>
      ${e.reasonText===``?L:F`<div class="ls-text ls-secondary">${e.reasonText}</div>`}
      ${n===``?L:F`<div class="ls-text ls-secondary">${t(`load.back`,{eta:n})}</div>`}
      ${e.state===`shed`&&e.override?.current?.startsWith(`keep_on_`)?F`<div class="ls-text ls-secondary">${t(`load.kept_on`)}</div>`:L}
      ${e.overrideUntilIso===void 0?L:F`<div class="ls-text ls-secondary">
              ${t(`load.override_until`,{time:an(e.overrideUntilIso,this.lang)})}
            </div>`}
      ${r.length===0?L:F`<div class="ls-row" role="group" aria-label=${`${e.name}: ${t(`load.override`)}`}>
              ${r.map(n=>F`<button
                    type="button"
                    aria-pressed=${e.override?.current===n?`true`:`false`}
                    @click=${()=>J(this,`ls-select-option`,{entityId:e.override?.entityId??``,option:n})}
                  >
                    ${tn(n,t)}
                  </button>`)}
            </div>`}
    `}}),Y(`ls-pause-control`,class extends G{static{this.properties={pause:{attribute:!1},t:{attribute:!1}}}static{this.styles=q}constructor(){super(),this.t=e=>e}render(){let e=this.pause;if(e===void 0)return L;let t=this.t;if(!e.available||e.options.length===0)return F`<div class="ls-row ls-secondary">
        ${K(`mdi:alert-circle-outline`)}<span>${t(`pause.title`)}: ${t(`common.unavailable`)}</span>
      </div>`;let n=e.current!==`automatic`,r=[...e.options].sort((e,t)=>Number(t===`automatic`)-Number(e===`automatic`));return F`
      <div class="ls-row"><span class="ls-grow">${t(`pause.title`)}</span></div>
      ${n?F`<div class="ls-row ls-state ls-state-shed">${K(`mdi:pause`)}<span>${t(`pause.active`)}</span></div>`:L}
      <div class="ls-row" role="group" aria-label=${t(`pause.title`)}>
        ${r.map(n=>F`<button
              type="button"
              aria-pressed=${e.current===n?`true`:`false`}
              @click=${()=>J(this,`ls-select-option`,{entityId:e.entityId,option:n})}
            >
              ${nn(n,t)}
            </button>`)}
      </div>
    `}});var on={battery:`mdi:battery`,off:`mdi:power-plug-off`,undetermined:`mdi:help-circle`,ambiguous:`mdi:help-circle`};function sn(e,t){let n=`supply.${e}`,r=t(n);return r===n?void 0:r}function cn(e,t){return e===``?t(`supply.unknown`):sn(e,t)??e}function ln(e,t){return e===``?`mdi:help-circle`:sn(e,t)===void 0?`mdi:flash`:on[e]??`mdi:flash`}function un(e,t){let n=Math.round(e*60);return n>=1?t(`supply.runtime`,{hours:e>=1?t(`duration.hour`,{n:Math.round(e)}):t(`duration.min`,{n})}):t(`supply.runtime_none`)}Y(`ls-supply-header`,class extends G{static{this.properties={site:{attribute:!1},t:{attribute:!1}}}static{this.styles=q}constructor(){super(),this.t=e=>e}render(){let e=this.site;if(e===void 0)return L;let t=this.t;return F`
      <div class="ls-row">
        <span class="ls-state"
          >${K(ln(e.supplyText,t))}<span>${t(`supply.title`)}: ${cn(e.supplyText,t)}</span></span
        >
        ${e.batteryRuntimeH===void 0?L:F`<span class="ls-secondary"
                >${K(`mdi:battery`)}${un(e.batteryRuntimeH,t)}</span
              >`}
      </div>
      ${e.monitorOnly?F`<div class="ls-banner" role="status">
              ${K(`mdi:information-outline`)}<span class="ls-grow">${t(`supply.monitor_only`)}</span>
            </div>`:L}
    `}});var dn={en:{"common.not_set_up":`Load Shedder is not set up`,"common.site_missing":`The selected site was not found`,"common.several_sites":`Several sites found. Showing the first; choose one in the card settings.`,"common.showing_site":`Showing {name}.`,"common.unavailable":`Unavailable`,"common.error":`The action failed: {message}`,"common.error_generic":`The action failed`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Supply`,"supply.battery":`Battery`,"supply.off":`Off`,"supply.undetermined":`Undetermined`,"supply.ambiguous":`Ambiguous`,"supply.unknown":`Unknown`,"supply.runtime":`about {hours} left`,"supply.runtime_none":`less than a minute left`,"supply.monitor_only":`Monitor only: nothing is switched`,"state.on":`On`,"state.shed":`Shed`,"state.restoring":`Restoring`,"state.override":`Override`,"state.locked_out":`Locked out`,"state.unmanaged":`Unmanaged`,"state.undetermined":`Undetermined`,"state.unavailable":`Unavailable`,"load.back":`Back {eta}`,"load.override_until":`Override until {time}`,"load.override":`Override`,"load.kept_on":`Kept on: it comes back when there is room.`,"override.automatic":`Automatic`,"override.keep_on":`Keep on {duration}`,"override.keep_off":`Keep off`,"pause.title":`Pause shedding`,"pause.for":`Pause {duration}`,"pause.resume":`Resume`,"pause.active":`Shedding is paused`,"generator.title":`Generator`,"generator.start":`Start generator`,"generator.stop":`Stop generator`,"generator.state.idle":`Idle`,"generator.state.start_requested":`Start requested`,"generator.state.starting":`Starting`,"generator.state.running":`Running`,"generator.state.cooldown":`Cooling down`,"generator.state.failed":`Failed`,"generator.state.unavailable":`Unavailable`,"tier.heading":`Tier: {name}`,"tier.none":`No tier`,"loads.title":`Loads`,"loads.empty":`No loads to show`,"recent.title":`Recent actions`,"recent.empty":`No recent actions`,"banner.connection_lost":`Connection lost`,"banner.reload_needed":`The integration was updated. Reload this page.`,"banner.reload":`Reload`,"panel.site":`Site`,"panel.menu":`Menu`,"panel.connecting":`Connecting to live updates…`,"card.site":`Site`,"card.title":`Title`,"card.show_generators":`Show generators`,"card.show_pause":`Show pause control`},ar:{"common.not_set_up":`Load Shedder غير مُعدّ`,"common.site_missing":`لم يُعثر على الموقع المحدد`,"common.several_sites":`يوجد أكثر من موقع. يُعرض الأول؛ اختر موقعًا من إعدادات البطاقة.`,"common.showing_site":`المعروض: {name}.`,"common.unavailable":`غير متاح`,"common.error":`فشل الإجراء: {message}`,"common.error_generic":`فشل الإجراء`,"duration.min":`{n} د`,"duration.hour":`{n} س`,"duration.hour_min":`{h} س {m} د`,"supply.title":`التغذية`,"supply.battery":`البطارية`,"supply.off":`مقطوعة`,"supply.undetermined":`غير محددة`,"supply.ambiguous":`غير واضحة`,"supply.unknown":`غير معروفة`,"supply.runtime":`يتبقى نحو {hours}`,"supply.runtime_none":`يتبقى أقل من دقيقة`,"supply.monitor_only":`المراقبة فقط: لا يتم فصل أي حمل`,"state.on":`يعمل`,"state.shed":`مفصول`,"state.restoring":`تتم إعادة الوصل`,"state.override":`تجاوز`,"state.locked_out":`مقفل`,"state.unmanaged":`غير مُدار`,"state.undetermined":`غير محدد`,"state.unavailable":`غير متاح`,"load.back":`يعود {eta}`,"load.override_until":`التجاوز حتى {time}`,"load.override":`تجاوز`,"load.kept_on":`مُبقى مشغّلًا: يعود عند توفر القدرة المتاحة.`,"override.automatic":`تلقائي`,"override.keep_on":`إبقاؤه مشغّلًا {duration}`,"override.keep_off":`إبقاؤه متوقفًا`,"pause.title":`إيقاف الفصل مؤقتًا`,"pause.for":`إيقاف مؤقت {duration}`,"pause.resume":`استئناف الفصل`,"pause.active":`الفصل متوقف مؤقتًا`,"generator.title":`المولّد`,"generator.start":`تشغيل المولّد`,"generator.stop":`إيقاف المولّد`,"generator.state.idle":`خامل`,"generator.state.start_requested":`طُلب التشغيل`,"generator.state.starting":`جارٍ بدء التشغيل`,"generator.state.running":`قيد التشغيل`,"generator.state.cooldown":`قيد التبريد`,"generator.state.failed":`فشل`,"generator.state.unavailable":`غير متاح`,"tier.heading":`مستوى الأولوية: {name}`,"tier.none":`بلا مستوى`,"loads.title":`الأحمال`,"loads.empty":`لا توجد أحمال للعرض`,"recent.title":`الإجراءات الأخيرة`,"recent.empty":`لا توجد إجراءات حديثة`,"banner.connection_lost":`انقطع الاتصال`,"banner.reload_needed":`تم تحديث التكامل. أعد تحميل هذه الصفحة.`,"banner.reload":`إعادة التحميل`,"panel.site":`الموقع`,"panel.menu":`القائمة`,"panel.connecting":`جارٍ الاتصال بالتحديثات الحية…`,"card.site":`الموقع`,"card.title":`العنوان`,"card.show_generators":`إظهار المولّدات`,"card.show_pause":`إظهار التحكم بالإيقاف المؤقت`},fr:{"common.not_set_up":`Load Shedder n'est pas configuré`,"common.site_missing":`Le site choisi est introuvable`,"common.several_sites":`Plusieurs sites trouvés. Le premier est affiché ; choisissez-en un dans les réglages de la carte.`,"common.showing_site":`Affichage : {name}.`,"common.unavailable":`Indisponible`,"common.error":`L'action a échoué : {message}`,"common.error_generic":`L'action a échoué`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Alimentation`,"supply.battery":`Batterie`,"supply.off":`Coupée`,"supply.undetermined":`Indéterminée`,"supply.ambiguous":`Ambiguë`,"supply.unknown":`Inconnue`,"supply.runtime":`il reste environ {hours}`,"supply.runtime_none":`il reste moins d'une minute`,"supply.monitor_only":`Observation seule : aucune charge n'est délestée`,"state.on":`Allumée`,"state.shed":`Délestée`,"state.restoring":`Rétablissement`,"state.override":`Forçage`,"state.locked_out":`Verrouillée`,"state.unmanaged":`Non gérée`,"state.undetermined":`Indéterminée`,"state.unavailable":`Indisponible`,"load.back":`Retour {eta}`,"load.override_until":`Forçage jusqu'à {time}`,"load.override":`Forçage`,"load.kept_on":`Maintenue allumée : elle revient dès qu'il y a de la marge.`,"override.automatic":`Automatique`,"override.keep_on":`Garder allumée {duration}`,"override.keep_off":`Garder éteinte`,"pause.title":`Mettre le délestage en pause`,"pause.for":`Pause de {duration}`,"pause.resume":`Reprendre`,"pause.active":`Le délestage est en pause`,"generator.title":`Groupe électrogène`,"generator.start":`Démarrer le groupe électrogène`,"generator.stop":`Arrêter le groupe électrogène`,"generator.state.idle":`À l'arrêt`,"generator.state.start_requested":`Démarrage demandé`,"generator.state.starting":`Démarrage`,"generator.state.running":`En marche`,"generator.state.cooldown":`Refroidissement`,"generator.state.failed":`En échec`,"generator.state.unavailable":`Indisponible`,"tier.heading":`Palier : {name}`,"tier.none":`Sans palier`,"loads.title":`Charges`,"loads.empty":`Aucune charge à afficher`,"recent.title":`Actions récentes`,"recent.empty":`Aucune action récente`,"banner.connection_lost":`Connexion perdue`,"banner.reload_needed":`L'intégration a été mise à jour. Rechargez cette page.`,"banner.reload":`Recharger`,"panel.site":`Site`,"panel.menu":`Menu`,"panel.connecting":`Connexion aux mises à jour en direct…`,"card.site":`Site`,"card.title":`Titre`,"card.show_generators":`Afficher les groupes électrogènes`,"card.show_pause":`Afficher la commande de pause`}},er=new Set([`ar`]);function tr(e,t){let n=e.toLowerCase().split(/[-_]/)[0]??``,r=n===`ar`||n===`fr`?n:`en`,i=t[r]??{},a=t.en??{};return{t:(e,t)=>{let n=i[e]??a[e]??e;return t===void 0?n:n.replace(/\{(\w+)\}/g,(e,n)=>n in t?String(t[n]):e)},dir:er.has(r)?`rtl`:`ltr`,lang:r}}function X(e){return tr(e,dn)}var nr=`load_shedder`,rr=[`on`,`shed`,`restoring`,`override`,`locked_out`,`unmanaged`,`undetermined`],ir=new Set([`unavailable`,`unknown`]);function ar(e){let t=new Map;for(let n of Object.values(e.entities??{})){if(n.platform!==nr||!n.device_id||!n.translation_key)continue;let e=t.get(n.device_id)??new Map;e.set(n.translation_key,n.entity_id),t.set(n.device_id,e)}return t}function Z(e,t){return t===void 0?void 0:e.states?.[t]}function Q(e){return e===void 0||ir.has(e.state)?void 0:e.state}function or(e){return typeof e==`string`?e:``}function sr(e){return typeof e==`string`&&!Number.isNaN(Date.parse(e))?e:void 0}function cr(e){if(typeof e==`number`)return Number.isFinite(e)?e:void 0;if(typeof e!=`string`||e.trim()===``)return;let t=Number(e);return Number.isFinite(t)?t:void 0}function lr(e){let t=e.identifiers;if(Array.isArray(t)){for(let e of t)if(Array.isArray(e)&&e.length===2&&e[0]===nr&&typeof e[1]==`string`)return e[1]}}function $(e){return e.name_by_user||e.name||e.id}function ur(e,t){if(t===void 0)return;let n=Z(e,t),r=n?.attributes?.options;return{entityId:t,options:Array.isArray(r)?r.filter(e=>typeof e==`string`):[],current:Q(n)??``,available:Q(n)!==void 0}}function dr(e,t,n){let r=n.get(`status`)??``,i=Z(e,r),a=Q(i),o=a!==void 0,s=i?.attributes??{},c=o?rr.includes(a)?a:`undetermined`:`unavailable`,l={deviceId:t.id,name:$(t),statusEntityId:r,state:c,available:o,reasonText:o?or(s.reason_text):``,tierName:or(s.tier),tierLevel:cr(s.tier_level)??0},u=lr(t);u!==void 0&&(l.subentryId=u);let d=o?sr(s.eta):void 0;d!==void 0&&(l.etaIso=d);let f=o?sr(s.override_until):void 0;f!==void 0&&(l.overrideUntilIso=f);let p=ur(e,n.get(`override`));return p!==void 0&&(l.override=p),l}function ei(e,t,n){let r=n.get(`generator_state`)??``,i=Z(e,r);return{deviceId:t.id,name:$(t),stateEntityId:r,state:Q(i)??`unavailable`,mayStart:i?.attributes?.household_may_start===!0&&Q(i)!==void 0}}function ti(e,t,n){let r=n.get(`supply_source`),i=Z(e,r),a={deviceId:t.id,name:$(t),supplyText:Q(i)??``,monitorOnly:i?.attributes?.monitor_only===!0,loads:[],generators:[]},o=lr(t);o!==void 0&&(a.entryId=o),r!==void 0&&(a.supplyEntityId=r);let s=cr(Q(Z(e,n.get(`battery_runtime`))));s!==void 0&&(a.batteryRuntimeH=s);let c=ur(e,n.get(`pause`));return c!==void 0&&(a.pause=c),a}function ni(e){let t=ar(e),n=e.devices??{},r=new Map;for(let[i,a]of t){let t=n[i];t!==void 0&&a.has(`supply_source`)&&r.set(i,ti(e,t,a))}for(let[i,a]of t){let t=n[i],o=t?.via_device_id?r.get(t.via_device_id):void 0;t!==void 0&&o!==void 0&&(a.has(`status`)&&o.loads.push(dr(e,t,a)),a.has(`generator_state`)&&o.generators.push(ei(e,t,a)))}let i=(e,t)=>e.name.localeCompare(t.name);for(let e of r.values())e.loads.sort((e,t)=>e.tierLevel-t.tierLevel||i(e,t)),e.generators.sort(i);return[...r.values()].sort(i)}var ri=3e4;function ii(e){return e instanceof Error?e.message:typeof e==`string`?e:typeof e==`object`&&e&&`message`in e&&typeof e.message==`string`?e.message:``}var ai=class{constructor(e,t){this._host=e,this._getHass=t,this.error=void 0,this.now=new Date,e.addController(this)}hostConnected(){this._timer===void 0&&(this._timer=setInterval(()=>{this.now=new Date,this._host.requestUpdate()},ri))}hostDisconnected(){this._timer!==void 0&&clearInterval(this._timer),this._timer=void 0}onSelect(e){this._call(`select`,`select_option`,{option:e.detail.option},{entity_id:e.detail.entityId})}onGenerator(e){let{deviceId:t,kind:n}=e.detail;this._call(`load_shedder`,`generator_${n}`,{},{device_id:t})}async _call(e,t,n,r){try{await this._getHass()?.callService(e,t,n,r,!1),this.error=void 0}catch(e){this.error=ii(e)}this._host.requestUpdate()}};function oi(e,t,n){let r={type:`load_shedder/subscribe_status`};return t!==void 0&&(r.entry_id=t),e.connection.subscribeMessage(n,r)}function si(e){return e.callWS({type:`load_shedder/version`})}var ci=1e3,li=3e4;function ui(e){return typeof e==`object`&&!!e}function di(e){let t=e=>Array.isArray(e)?e.filter(ui):[];return{...e,loads:t(e.loads),recent:t(e.recent)}}function ea(e,t){let n=new Date(e);if(Number.isNaN(n.getTime()))return``;try{return new Intl.DateTimeFormat(t,{timeStyle:`short`}).format(n)}catch{return new Intl.DateTimeFormat(`en`,{timeStyle:`short`}).format(n)}}Y(`load-shedder-household-panel`,class extends G{static{this.properties={narrow:{type:Boolean},route:{attribute:!1},panel:{attribute:!1},_sites:{state:!0},_selected:{state:!0},_feed:{state:!0},_build:{state:!0},_lost:{state:!0}}}static{this.styles=[q,o`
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
    `]}constructor(){super(),this.reload=()=>location.reload(),this._translator=X(`en`),this._watch=[],this._actions=new ai(this,()=>this._hass),this._generation=0,this._running=!1,this._attempt=0,this._firstEvent=!1,this.narrow=!1,this._sites=[],this._selected=void 0,this._feed=void 0,this._build=``,this._lost=!1}set hass(e){let t=this._hass;this._hass=e,this._start(),t!==void 0&&t.entities===e.entities&&t.devices===e.devices&&t.language===e.language&&this._watch.every(([t,n])=>e.states?.[t]===n)||(t?.language!==e.language&&(this._translator=X(e.language)),this._watch=Object.values(e.entities??{}).filter(e=>e.platform===`load_shedder`).map(t=>[t.entity_id,e.states?.[t.entity_id]]),this._sites=ni(e))}connectedCallback(){super.connectedCallback(),this._start()}disconnectedCallback(){super.disconnectedCallback(),this._stop()}_start(){let e=this._hass;!this._running&&e!==void 0&&this.isConnected&&(this._running=!0,this._connect(e,++this._generation),this._readBuild(e,this._generation))}_stop(){this._running=!1,this._generation+=1,this._retry!==void 0&&clearTimeout(this._retry),this._retry=void 0,this._unsubscribe?.(),this._unsubscribe=void 0,this._attempt=0,this._feedVersion=void 0,this._firstEvent=!1}_connect(e,t){this._firstEvent=!0,oi(e,void 0,n=>{t===this._generation&&this._onFeed(n,e)}).then(e=>{t===this._generation?(this._unsubscribe=e,this._attempt=0,this._lost=!1):e()},()=>{if(t!==this._generation)return;this._lost=!0;let n=Math.min(ci*2**this._attempt,li);this._attempt+=1,this._retry=setTimeout(()=>{this._retry=void 0,t===this._generation&&this._connect(this._hass??e,t)},n)})}_readBuild(e,t){si(e).then(e=>{t===this._generation&&typeof e?.build==`string`&&(this._build=e.build)},()=>void 0)}_onFeed(e,t){typeof e==`object`&&e&&Array.isArray(e.sites)&&(this._lost=!1,this._feed={...e,sites:e.sites.filter(ui).map(di)},(this._firstEvent||this._feedVersion!==void 0&&this._feedVersion!==e.version)&&this._readBuild(this._hass??t,this._generation),this._firstEvent=!1,this._feedVersion=e.version)}_site(){return this._sites.find(e=>e.deviceId===this._selected)??this._sites[0]}_feedSite(e){let t=this._feed?.sites??[];return e.entryId===void 0?t.find(t=>t.name===e.name)??(t.length===1&&this._sites.length===1?t[0]:void 0):t.find(t=>t.entry_id===e.entryId)}_groups(e,t){let n=new Map;for(let r of e.loads){let e=r.subentryId===void 0?t?.loads.find(e=>e.name===r.name):t?.loads.find(e=>e.id===r.subentryId),i=e?.tier_level??r.tierLevel,a=e?.tier??r.tierName,o=n.get(i)??{level:i,name:``,loads:[]};o.name===``&&(o.name=a),o.loads.push(r),n.set(i,o)}return[...n.values()].sort((e,t)=>e.level-t.level)}willUpdate(){this.setAttribute(`dir`,this._translator.dir)}_header(e){let{t}=this._translator;return F`<div class="ls-header">
      ${this.narrow?F`<button
              type="button"
              aria-label=${t(`panel.menu`)}
              @click=${()=>J(this,`hass-toggle-menu`,void 0)}
            >
              ${K(`mdi:menu`)}
            </button>`:L}
      <div class="ls-header-title">${e?.name??`Load Shedder`}</div>
      ${this._sites.length>1?F`<select
              aria-label=${t(`panel.site`)}
              @change=${e=>this._selected=e.target.value}
            >
              ${this._sites.map(t=>F`<option value=${t.deviceId} ?selected=${t.deviceId===e?.deviceId}>${t.name}</option>`)}
            </select>`:L}
    </div>`}_banners(){let{t:e}=this._translator;return F`
      ${this._build!==``&&this._build!==`10260a2ccdfd`?F`<div class="ls-banner" role="status">
              ${K(`mdi:alert-circle-outline`)}<span class="ls-grow">${e(`banner.reload_needed`)}</span>
              <button type="button" @click=${()=>this.reload()}>${e(`banner.reload`)}</button>
            </div>`:L}
      ${this._lost?F`<ls-banner kind="warning" .text=${e(`banner.connection_lost`)}></ls-banner>`:L}
      ${this._actions.error===void 0?L:F`<ls-banner
              kind="warning"
              .text=${this._actions.error===``?e(`common.error_generic`):e(`common.error`,{message:this._actions.error})}
            ></ls-banner>`}
      ${this._feed===void 0&&!this._lost?F`<ls-banner kind="info" .text=${e(`panel.connecting`)}></ls-banner>`:L}
    `}render(){if(this._hass===void 0)return L;let{t:e,lang:t}=this._translator,n=this._site();if(n===void 0)return F`${this._header(void 0)}
        <div class="ls-body"><ls-banner kind="info" .text=${e(`common.not_set_up`)}></ls-banner></div>`;let r=this._feedSite(n),i=this._groups(n,r),a=r?.recent??[];return F`
      ${this._header(n)}
      <div
        class="ls-body ls-container"
        @ls-select-option=${e=>this._actions.onSelect(e)}
        @ls-generator-request=${e=>this._actions.onGenerator(e)}
      >
        ${this._banners()}
        <ls-supply-header .site=${n} .t=${e}></ls-supply-header>
        ${n.pause===void 0?L:F`<ls-pause-control .pause=${n.pause} .t=${e}></ls-pause-control>`}
        ${n.generators.length===0?L:F`<div class="ls-grid">
                ${n.generators.map(t=>F`<ls-generator-controls .generator=${t} .t=${e}></ls-generator-controls>`)}
              </div>`}
        <h2>${e(`loads.title`)}</h2>
        ${n.loads.length===0?F`<div class="ls-secondary">${e(`loads.empty`)}</div>`:L}
        ${i.map(n=>F`<h3>${n.name===``?e(`tier.none`):e(`tier.heading`,{name:n.name})}</h3>
              <div class="ls-grid">
                ${n.loads.map(n=>F`<ls-load-row .load=${n} .now=${this._actions.now} .t=${e} .lang=${t}></ls-load-row>`)}
              </div>`)}
        <h2>${e(`recent.title`)}</h2>
        ${a.length===0?F`<div class="ls-secondary">${e(`recent.empty`)}</div>`:F`<ul>
                ${a.map(e=>F`<li><span class="ls-time">${ea(e.time,t)}</span><span>${e.text}</span></li>`)}
              </ul>`}
      </div>
    `}});