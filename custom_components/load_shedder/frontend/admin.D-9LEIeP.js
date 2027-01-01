var e=globalThis,t=e.ShadowRoot&&(e.ShadyCSS===void 0||e.ShadyCSS.nativeShadow)&&`adoptedStyleSheets`in Document.prototype&&`replace`in CSSStyleSheet.prototype,n=Symbol(),r=new WeakMap,i=class{constructor(e,t,r){if(this._$cssResult$=!0,r!==n)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,n=this.t;if(t&&e===void 0){let t=n!==void 0&&n.length===1;t&&(e=r.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),t&&r.set(n,e))}return e}toString(){return this.cssText}},a=e=>new i(typeof e==`string`?e:e+``,void 0,n),o=(e,...t)=>new i(e.length===1?e[0]:t.reduce((t,n,r)=>t+(e=>{if(!0===e._$cssResult$)return e.cssText;if(typeof e==`number`)return e;throw Error(`Value passed to 'css' function must be a 'css' function result: `+e+`. Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.`)})(n)+e[r+1],e[0]),e,n),s=(n,r)=>{if(t)n.adoptedStyleSheets=r.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let t of r){let r=document.createElement(`style`),i=e.litNonce;i!==void 0&&r.setAttribute(`nonce`,i),r.textContent=t.cssText,n.appendChild(r)}},c=t?e=>e:e=>e instanceof CSSStyleSheet?(e=>{let t=``;for(let n of e.cssRules)t+=n.cssText;return a(t)})(e):e,{is:l,defineProperty:u,getOwnPropertyDescriptor:d,getOwnPropertyNames:f,getOwnPropertySymbols:p,getPrototypeOf:m}=Object,ee=globalThis,te=ee.trustedTypes,ne=te?te.emptyScript:``,re=ee.reactiveElementPolyfillSupport,ie=(e,t)=>e,ae={toAttribute(e,t){switch(t){case Boolean:e=e?ne:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e)}return e},fromAttribute(e,t){let n=e;switch(t){case Boolean:n=e!==null;break;case Number:n=e===null?null:Number(e);break;case Object:case Array:try{n=JSON.parse(e)}catch{n=null}}return n}},oe=(e,t)=>!l(e,t),se={attribute:!0,type:String,converter:ae,reflect:!1,useDefault:!1,hasChanged:oe};Symbol.metadata??=Symbol(`metadata`),ee.litPropertyMetadata??=new WeakMap;var ce=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=se){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&u(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:i}=d(this.prototype,e)??{get(){return this[t]},set(e){this[t]=e}};return{get:r,set(t){let a=r?.call(this);i?.call(this,t),this.requestUpdate(e,a,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??se}static _$Ei(){if(this.hasOwnProperty(ie(`elementProperties`)))return;let e=m(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(ie(`finalized`)))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(ie(`properties`))){let e=this.properties,t=[...f(e),...p(e)];for(let n of t)this.createProperty(n,e[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[e,n]of t)this.elementProperties.set(e,n)}this._$Eh=new Map;for(let[e,t]of this.elementProperties){let n=this._$Eu(e,t);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let e of n)t.unshift(c(e))}else e!==void 0&&t.push(c(e));return t}static _$Eu(e,t){let n=t.attribute;return!1===n?void 0:typeof n==`string`?n:typeof e==`string`?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return s(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&!0===n.reflect){let i=(n.converter?.toAttribute===void 0?ae:n.converter).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(r):this.setAttribute(r,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let e=n.getPropertyOptions(r),i=typeof e.converter==`function`?{fromAttribute:e.converter}:e.converter?.fromAttribute===void 0?ae:e.converter;this._$Em=r;let a=i.fromAttribute(t,e.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(e,t,n,r=!1,i){if(e!==void 0){let a=this.constructor;if(!1===r&&(i=this[e]),n??=a.getPropertyOptions(e),!((n.hasChanged??oe)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,n))))return;this.C(e,t,n)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:i},a){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,a??t??this[e]),!0!==i||a!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),!0===r&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[e,t]of this._$Ep)this[e]=t;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[t,n]of e){let{wrapped:e}=n,r=this[t];!0!==e||this._$AL.has(t)||r===void 0||this.C(t,void 0,n,r)}}let e=!1,t=this._$AL;try{(e=this.shouldUpdate(t))?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(t){throw e=!1,this._$EM(),t}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(e){}firstUpdated(e){}};ce.elementStyles=[],ce.shadowRootOptions={mode:`open`},ce[ie(`elementProperties`)]=new Map,ce[ie(`finalized`)]=new Map,re?.({ReactiveElement:ce}),(ee.reactiveElementVersions??=[]).push(`2.1.2`);var le=globalThis,ue=e=>e,de=le.trustedTypes,fe=de?de.createPolicy(`lit-html`,{createHTML:e=>e}):void 0,pe=`$lit$`,h=`lit$${Math.random().toFixed(9).slice(2)}$`,me=`?`+h,he=`<${me}>`,g=document,ge=()=>g.createComment(``),_e=e=>e===null||typeof e!=`object`&&typeof e!=`function`,et=Array.isArray,tt=e=>et(e)||typeof e?.[Symbol.iterator]==`function`,nt=`[ 	
\f\r]`,rt=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,it=/-->/g,at=/>/g,ot=RegExp(`>|${nt}(?:([^\\s"'>=/]+)(${nt}*=${nt}*(?:[^ 	
\r"'\`<>=]|("|')|))|$)`,`g`),st=/'/g,ct=/"/g,lt=/^(?:script|style|textarea|title)$/i,_=(e=>(t,...n)=>({_$litType$:e,strings:t,values:n}))(1),v=Symbol.for(`lit-noChange`),y=Symbol.for(`lit-nothing`),ut=new WeakMap,dt=g.createTreeWalker(g,129);function ft(e,t){if(!et(e)||!e.hasOwnProperty(`raw`))throw Error(`invalid template strings array`);return fe===void 0?t:fe.createHTML(t)}var pt=(e,t)=>{let n=e.length-1,r=[],i,a=t===2?`<svg>`:t===3?`<math>`:``,o=rt;for(let t=0;t<n;t++){let n=e[t],s,c,l=-1,u=0;for(;u<n.length&&(o.lastIndex=u,(c=o.exec(n))!==null);)u=o.lastIndex,o===rt?c[1]===`!--`?o=it:c[1]===void 0?c[2]===void 0?c[3]!==void 0&&(o=ot):(lt.test(c[2])&&(i=RegExp(`</`+c[2],`g`)),o=ot):o=at:o===ot?c[0]===`>`?(o=i??rt,l=-1):c[1]===void 0?l=-2:(l=o.lastIndex-c[2].length,s=c[1],o=c[3]===void 0?ot:c[3]===`"`?ct:st):o===ct||o===st?o=ot:o===it||o===at?o=rt:(o=ot,i=void 0);let d=o===ot&&e[t+1].startsWith(`/>`)?` `:``;a+=o===rt?n+he:l>=0?(r.push(s),n.slice(0,l)+pe+n.slice(l)+h+d):n+h+(l===-2?t:d)}return[ft(e,a+(e[n]||`<?>`)+(t===2?`</svg>`:t===3?`</math>`:``)),r]},mt=class e{constructor({strings:t,_$litType$:n},r){let i;this.parts=[];let a=0,o=0,s=t.length-1,c=this.parts,[l,u]=pt(t,n);if(this.el=e.createElement(l,r),dt.currentNode=this.el.content,n===2||n===3){let e=this.el.content.firstChild;e.replaceWith(...e.childNodes)}for(;(i=dt.nextNode())!==null&&c.length<s;){if(i.nodeType===1){if(i.hasAttributes())for(let e of i.getAttributeNames())if(e.endsWith(pe)){let t=u[o++],n=i.getAttribute(e).split(h),r=/([.?@])?(.*)/.exec(t);c.push({type:1,index:a,name:r[2],strings:n,ctor:r[1]===`.`?tn:r[1]===`?`?nn:r[1]===`@`?rn:en}),i.removeAttribute(e)}else e.startsWith(h)&&(c.push({type:6,index:a}),i.removeAttribute(e));if(lt.test(i.tagName)){let e=i.textContent.split(h),t=e.length-1;if(t>0){i.textContent=de?de.emptyScript:``;for(let n=0;n<t;n++)i.append(e[n],ge()),dt.nextNode(),c.push({type:2,index:++a});i.append(e[t],ge())}}}else if(i.nodeType===8){if(i.data===me)c.push({type:2,index:a});else{let e=-1;for(;(e=i.data.indexOf(h,e+1))!==-1;)c.push({type:7,index:a}),e+=h.length-1}}a++}}static createElement(e,t){let n=g.createElement(`template`);return n.innerHTML=e,n}};function ht(e,t,n=e,r){if(t===v)return t;let i=r===void 0?n._$Cl:n._$Co?.[r],a=_e(t)?void 0:t._$litDirective$;return i?.constructor!==a&&(i?._$AO?.(!1),a===void 0?i=void 0:(i=new a(e))._$AT(e,n,r),r===void 0?n._$Cl=i:(n._$Co??=[])[r]=i),i!==void 0&&(t=ht(e,i._$AS(e,t.values),i,r)),t}var gt=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??g).importNode(t,!0);dt.currentNode=r;let i=dt.nextNode(),a=0,o=0,s=n[0];for(;s!==void 0;){if(a===s.index){let t;s.type===2?t=new _t(i,i.nextSibling,this,e):s.type===1?t=new s.ctor(i,s.name,s.strings,this,e):s.type===6&&(t=new an(i,this,e)),this._$AV.push(t),s=n[++o]}a!==s?.index&&(i=dt.nextNode(),a++)}return dt.currentNode=g,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings===void 0?n._$AI(e[t]):(n._$AI(e,n,t),t+=n.strings.length-2)),t++}},_t=class e{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=y,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=ht(this,e,t),_e(e)?e===y||e==null||e===``?(this._$AH!==y&&this._$AR(),this._$AH=y):e!==this._$AH&&e!==v&&this._(e):e._$litType$===void 0?e.nodeType===void 0?tt(e)?this.k(e):this._(e):this.T(e):this.$(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==y&&_e(this._$AH)?this._$AA.nextSibling.data=e:this.T(g.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n==`number`?this._$AC(e):(n.el===void 0&&(n.el=mt.createElement(ft(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let e=new gt(r,this),n=e.u(this.options);e.p(t),this.T(n),this._$AH=e}}_$AC(e){let t=ut.get(e.strings);return t===void 0&&ut.set(e.strings,t=new mt(e)),t}k(t){et(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,i=0;for(let a of t)i===n.length?n.push(r=new e(this.O(ge()),this.O(ge()),this,this.options)):r=n[i],r._$AI(a),i++;i<n.length&&(this._$AR(r&&r._$AB.nextSibling,i),n.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let t=ue(e).nextSibling;ue(e).remove(),e=t}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},en=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,i){this.type=1,this._$AH=y,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=i,n.length>2||n[0]!==``||n[1]!==``?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=y}_$AI(e,t=this,n,r){let i=this.strings,a=!1;if(i===void 0)e=ht(this,e,t,0),(a=!_e(e)||e!==this._$AH&&e!==v)&&(this._$AH=e);else{let r=e,o,s;for(e=i[0],o=0;o<i.length-1;o++)(s=ht(this,r[n+o],t,o))===v&&(s=this._$AH[o]),a||=!_e(s)||s!==this._$AH[o],s===y?e=y:e!==y&&(e+=(s??``)+i[o+1]),this._$AH[o]=s}a&&!r&&this.j(e)}j(e){e===y?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??``)}},tn=class extends en{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===y?void 0:e}},nn=class extends en{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==y)}},rn=class extends en{constructor(e,t,n,r,i){super(e,t,n,r,i),this.type=5}_$AI(e,t=this){if((e=ht(this,e,t,0)??y)===v)return;let n=this._$AH,r=e===y&&n!==y||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==y&&(n===y||r);r&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH==`function`?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},an=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){ht(this,e)}},on={M:pe,P:h,A:me,C:1,L:pt,R:gt,D:tt,V:ht,I:_t,H:en,N:nn,U:rn,B:tn,F:an};(0,le.litHtmlPolyfillSupport)?.(mt,_t),(le.litHtmlVersions??=[]).push(`3.3.3`);var sn=(e,t,n)=>{let r=n?.renderBefore??t,i=r._$litPart$;if(i===void 0){let e=n?.renderBefore??null;r._$litPart$=i=new _t(t.insertBefore(ge(),e),e,void 0,n??{})}return i._$AI(e),i},cn=globalThis,b=class extends ce{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=sn(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return v}};b._$litElement$=!0,b.finalized=!0,cn.litElementHydrateSupport?.({LitElement:b}),(0,cn.litElementPolyfillSupport)?.({LitElement:b}),(cn.litElementVersions??=[]).push(`4.2.2`);var ln={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},un=e=>(...t)=>({_$litDirective$:e,values:t}),dn=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}},{I:fn}=on,pn=e=>e,mn=()=>document.createComment(``),hn=(e,t,n)=>{let r=e._$AA.parentNode,i=t===void 0?e._$AB:t._$AA;if(n===void 0)n=new fn(r.insertBefore(mn(),i),r.insertBefore(mn(),i),e,e.options);else{let t=n._$AB.nextSibling,a=n._$AM,o=a!==e;if(o){let t;n._$AQ?.(e),n._$AM=e,n._$AP!==void 0&&(t=e._$AU)!==a._$AU&&n._$AP(t)}if(t!==i||o){let e=n._$AA;for(;e!==t;){let t=pn(e).nextSibling;pn(r).insertBefore(e,i),e=t}}}return n},x=(e,t,n=e)=>(e._$AI(t,n),e),gn={},_n=(e,t=gn)=>e._$AH=t,er=e=>e._$AH,tr=e=>{e._$AR(),e._$AA.remove()},nr=un(class extends dn{constructor(){super(...arguments),this.key=y}render(e,t){return this.key=e,t}update(e,[t,n]){return t!==this.key&&(_n(e),this.key=t),n}});function S(e,t,n){e.dispatchEvent(new CustomEvent(t,{detail:n,bubbles:!0,composed:!0}))}function C(e,t){customElements.get(e)||customElements.define(e,t)}var rr={"power-plug":`🔌`,"power-plug-off":`⊘`,"power-plug-off-outline":`⭘`,battery:`🔋`,"transmission-tower":`⌁`,flash:`⚡️`,"solar-power":`☀️`,"generator-stationary":`⚙️`,"clock-outline":`🕒`,lock:`🔒`,"help-circle":`❓`,"alert-circle-outline":`⚠️`,"information-outline":`ℹ️`,pause:`⏸️`,play:`▶️`,"check-circle":`✔️`,"close-circle":`✖️`,"format-list-numbered":`☰`,engine:`⚙️`,"battery-alert":`🪫`,history:`🕒`,"filter-off-outline":`⊘`,menu:`☰`,"dots-vertical":`⋮`,"arrow-left":`←`,"chevron-right":`›`},ir=`•`;function w(e){return customElements.get(`ha-icon`)===void 0?_`<span class="ls-icon" aria-hidden="true">${rr[e.replace(/^mdi:/,``)]??ir}</span>`:_`<ha-icon class="ls-icon" icon=${e.trim()===``?`mdi:help-circle`:e} aria-hidden="true"></ha-icon>`}function ar(e){window.history.pushState(null,``,e),window.dispatchEvent(new CustomEvent(`location-changed`,{detail:{replace:!1}}))}var T=o`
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
`;C(`ls-button`,class extends b{static{this.properties={variant:{type:String},busy:{type:Boolean},disabled:{type:Boolean},label:{type:String},accessibleLabel:{type:String},icon:{type:String}}}static{this.styles=o`
    ${T}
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
      border-radius: var(--ls-radius);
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
  `}constructor(){super(),this._guard=e=>{(this.busy||this.disabled)&&(e.stopImmediatePropagation(),e.preventDefault())},this.variant=`outlined`,this.busy=!1,this.disabled=!1,this.label=``,this.accessibleLabel=``,this.addEventListener(`click`,this._guard,!0)}render(){let e=this.busy?_`<span class="spinner" aria-hidden="true"></span>`:this.icon===void 0||this.icon===``?y:w(this.icon);return _`<button
      type="button"
      class=${this.variant}
      ?disabled=${this.disabled}
      aria-label=${this.accessibleLabel===``?y:this.accessibleLabel}
      aria-busy=${this.busy?`true`:y}
    >
      ${e}<span>${this.label}</span>
    </button>`}focus(e){this.shadowRoot?.querySelector(`button`)?.focus(e)}});var or={info:`mdi:information-outline`,warning:`mdi:alert-circle-outline`,error:`mdi:close-circle`,success:`mdi:check-circle`};C(`ls-alert`,class extends b{static{this.properties={tone:{type:String},text:{type:String},actionLabel:{type:String}}}static{this.styles=o`
    ${T}
    .alert {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ls-space-3);
      min-inline-size: 0;
      padding-block: var(--ls-space-2);
      padding-inline: var(--ls-space-3);
      border: 1px solid var(--ls-alert-color);
      border-inline-start-width: 4px;
      border-radius: var(--ls-radius);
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
  `}constructor(){super(),this.tone=`info`,this.text=``}render(){if(this.text===``)return y;let e=this.tone===`error`||this.tone===`warning`?`alert`:`status`,t=this.actionLabel??``;return _`<div class="alert ${this.tone}" role=${e}>
      ${w(or[this.tone])}<span class="ls-grow">${this.text}</span>${t===``?y:_`<ls-button
              variant="outlined"
              .label=${t}
              @click=${()=>S(this,`ls-alert-action`,void 0)}
            ></ls-button>`}
    </div>`}}),C(`ls-banner`,class extends b{static{this.properties={kind:{type:String},text:{type:String},actionLabel:{type:String}}}static{this.styles=o`
    :host {
      display: block;
    }
  `}constructor(){super(),this.kind=`info`,this.text=``,this.actionLabel=``}render(){return this.text===``?y:_`<ls-alert
      .tone=${this.kind===`warning`?`warning`:`info`}
      .text=${this.text}
      .actionLabel=${this.actionLabel}
      @ls-alert-action=${e=>{e.stopPropagation(),S(this,`ls-banner-action`,void 0)}}
    ></ls-alert>`}});var sr={en:{"common.not_set_up":`Load Shedder is not set up`,"common.site_missing":`The selected site was not found`,"common.several_sites":`Several sites found. Showing the first; choose one in the card settings.`,"common.showing_site":`Showing {name}.`,"common.error":`The action failed: {message}`,"common.error_generic":`The action failed`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Supply`,"supply.runtime":`about {hours} left`,"supply.runtime_none":`less than a minute left`,"supply.monitor_only":`Monitor only: nothing is switched`,"shedding.title":`Load shedding`,"shedding.mode":`Load shedding mode`,"shedding.on":`On`,"shedding.off":`Off`,"shedding.off_for":`Off {duration}`,"shedding.tiers_off":`Tiers switched off: {n}`,"shedding.status_supply":`On {supply}`,"shedding.supply_unknown":`Supply unavailable`,"shedding.limit_pct":`{pct} % of the limit`,"shedding.limit_unknown":`Limit unknown`,"shedding.meter_name":`Supply load`,"shedding.paused_until":`Paused until {time}`,"shedding.paused_open":`Paused until turned back on`,"shedding.paused":`Paused`,"shedding.pause_unavailable":`Pausing isn't available right now`,"tiers.title":`Tiers`,"tiers.level":`Tier {level}`,"tiers.state.on":`On`,"tiers.state.switched_off":`Switched off`,"tiers.state.overload_only":`Only on overload`,"tiers.state.unknown":`Unknown`,"tiers.back":`Back on in about {eta}`,"tiers.order":`· switched off from {level} up`,"tiers.turned_off_by":`Turned off by {name} at {time}`,"tiers.turned_off_at":`Turned off at {time}`,"tiers.devices":`Devices in {name}`,"tiers.switch":`Switch off on low battery: {name}`,"tiers.refuses":`Still switched off when needed: {names}`,"tiers.empty_heading":`Load Shedder isn't set up yet`,"tiers.empty_text":`Ask whoever manages Home Assistant to set it up.`,"tiers.empty_text_admin":`Add your power sources, tiers and loads in the admin panel.`,"tiers.open_admin":`Open the admin panel`,"state.on":`On`,"state.shed":`Shed`,"state.restoring":`Restoring`,"state.override":`Override`,"state.locked_out":`Locked out`,"state.unmanaged":`Unmanaged`,"state.undetermined":`Undetermined`,"state.unavailable":`Unavailable`,"load.turn_on_now":`Turn on now`,"load.turn_on_now_named":`Turn on now · {duration}, {name}`,"load.requested":`Requested…`,"load.state_kept_on":`Kept on`,"load.state_kept_off":`Kept off`,"load.cancel":`Cancel`,"load.cancel_named":`Cancel: {name} back to automatic`,"load.kept_on_until":`Kept on until {time}`,"load.override_unavailable":`Override unavailable`,"override.automatic":`Automatic`,"override.keep_on":`Keep on {duration}`,"override.keep_off":`Keep off`,"generator.start":`Start generator`,"generator.stop":`Stop generator`,"generator.state.idle":`Idle`,"generator.state.start_requested":`Start requested`,"generator.state.starting":`Starting`,"generator.state.running":`Running`,"generator.state.cooldown":`Cooling down`,"generator.state.failed":`Failed`,"generator.state.unavailable":`Unavailable`,"banner.connection_lost":`Connection lost`,"banner.reload_needed":`The integration was updated. Reload this page.`,"banner.reload":`Reload`,"panel.site":`Site`,"panel.admin":`Admin`,"panel.title_site":`Load Shedder · {site}`,"panel.menu":`Menu`,"panel.connecting":`Connecting to live updates…`,"card.site":`Site`,"card.title":`Title`,"card.show_generators":`Show generators`,"card.show_pause":`Show pause control`,"card.show_tiers":`Show tiers`,"admin.site":`Site`,"admin.sites_empty":`No sites are set up`,"admin.not_admin":`This panel is for administrators only`,"admin.title":`Load Shedder`,"admin.nav.overview":`Overview`,"admin.nav.activity":`Activity`,"admin.nav.back":`Back`,"admin.nav.set_up":`Set up`,"admin.section.sources.intro":`Where the house gets its power, and the inputs sources share.`,"admin.section.tiers.intro":`Groups of devices that are switched off together, in order.`,"admin.section.loads.intro":`The devices Load Shedder switches, by tier.`,"admin.section.options.intro":`Settings for the whole site.`,"admin.menu.more":`More actions`,"admin.menu.export":`Export settings`,"admin.menu.release_all":`Release all switched-off devices`,"admin.check.supply":`Supply`,"admin.check.tier":`Tier`,"admin.check.guard":`Overload guard`,"admin.check.restore":`Restore`,"admin.check.lockout":`Lockout`,"admin.check.override":`Override`,"admin.check.release":`Release`,"admin.check.monitor_only":`Monitor only`,"admin.result.ok":`OK`,"admin.result.blocks":`Blocks`,"admin.result.info":`Note`,"admin.why.title":`Why now`,"admin.why.eta":`Expected {time}`,"admin.source.title":`Sources`,"admin.source.starting":`Starting`,"admin.action.release_all":`Release all`,"admin.action.cancel_release":`Cancel release`,"admin.action.monitor_only_on":`Monitor only on`,"admin.action.monitor_only_off":`Monitor only off`,"admin.action.clear_lockout":`Clear lockout`,"admin.action.clear_failed_start":`Clear failed start`,"admin.action.confirm":`Confirm`,"admin.action.cancel":`Cancel`,"admin.confirm.release_all":`Release all shed loads? They are restored one after another, and the supply may become overloaded.`,"admin.confirm.monitor_only_on":`Turn monitor only on? Nothing is switched until you turn it off.`,"admin.confirm.monitor_only_off":`Turn monitor only off? Loads are switched again.`,"admin.banner.removed":`This site was removed. Choose another site.`,"admin.banner.site_not_loaded":`The requested site is not loaded. Showing the first site instead.`,"admin.banner.render_error":`This view could not be drawn. Use the load_shedder.* actions in Developer tools instead.`,"admin.empty.sources":`No sources`,"admin.empty.tiers":`No tiers`,"admin.empty.checks":`No checks`,"admin.trace.filter.all":`All`,"admin.trace.filter.applied":`Done`,"admin.trace.filter.would":`Would do`,"admin.trace.filter.refused":`Refused`,"admin.trace.filter.failed":`Failed`,"admin.export.title":`Export configuration`,"admin.export.failed":`The export failed: {message}`,"admin.supply.candidates":`Candidates: {names}`,"admin.supply.evidence":`Evidence: {text}`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.over_target":`Over target`,"admin.source.over_cap":`Over the active limit`,"admin.tier.level":`Level {level}`,"admin.load.tier_missing":`Tier missing`,"admin.load.why_toggle":`Why now: {name}`,"admin.trace.filter_target":`Device or source`,"admin.trace.filter_outcome":`Outcome`,"admin.trace.target_removed":`Removed device or source`,"admin.trace.show_forget":`Show internal entries`,"admin.trace.action.shed":`{target} switched off`,"admin.trace.action.restore":`{target} turned back on`,"admin.trace.action.gen_start":`{target} started`,"admin.trace.action.gen_stop":`{target} stopped`,"admin.trace.action.forget":`{target}: state forgotten`,"admin.trace.action.tier_off":`{target}: load shedding turned off`,"admin.trace.action.tier_on":`{target}: load shedding turned back on`,"admin.trace.action.floor_reset":`{target}: battery floor reset`,"admin.section.activity.intro":`What Load Shedder did, and why. Newest first.`,"admin.trace.day.today":`Today`,"admin.trace.day.yesterday":`Yesterday`,"admin.trace.empty.nothing.title":`No activity yet`,"admin.trace.empty.nothing.text":`Decisions show here once Load Shedder acts or would act. Monitor only records what it would have done.`,"admin.trace.empty.none.title":`Nothing matches these filters`,"admin.trace.empty.none.text":`Change the filters to see more of what Load Shedder did.`,"admin.trace.show_all":`Show all`,"admin.confirm.title":`Please confirm`,"admin.sites_loading":`Loading sites…`,"admin.field.default":`(default)`,"admin.field.not_a_number":`Enter a number.`,"admin.field.not_a_time":`Enter a time such as 22:00.`,"admin.field.remove_value":`Remove {value}`,"admin.field.add_value":`Add`,"admin.field.none":`Not set`,"admin.field.on":`On`,"admin.field.off":`Off`,"admin.picker.search":`Search by name or entity ID`,"admin.picker.no_match":`No matching entity.`,"admin.picker.narrow":`Type to narrow the list`,"admin.picker.used_by":`Used by {name}`,"admin.picker.missing":`Missing`,"admin.picker.remove":`Remove {name}`,"admin.live.unavailable":`Unavailable`,"admin.error.action_required":`Choose what to do when this load is shed.`,"admin.error.allowed_sources_required":`Choose at least one source.`,"admin.error.band_hysteresis":`Restore above must be higher than shed below.`,"admin.error.band_incomplete":`Enter both values or neither.`,"admin.error.battery_exists":`The site already has a battery.`,"admin.error.battery_level_required":`Choose either a state-of-charge sensor or a voltage sensor.`,"admin.error.cap_required":`Enter a maximum current or a maximum power.`,"admin.error.entity_in_use":`Another load already manages this entity.`,"admin.error.evidence_required":`Choose at least one sensor that shows whether power is there: a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.hold_needs_switch":`Hold mode needs a switch or toggle helper output. Choose one, or switch to pulse.`,"admin.error.house_load_entity_required":`Choose the house load sensor.`,"admin.error.invalid_duration":`Enter whole minutes greater than 0.`,"admin.error.invalid_format":`This value is not valid.`,"admin.error.invalid_position_map":`Map each state to one of the members.`,"admin.error.invalid_state_map":`Use only connected, running, starting or off as values, in a list of state: value pairs.`,"admin.error.level_in_use":`Another tier already has this level.`,"admin.error.member_in_other_group":`A source can be in only one group.`,"admin.error.members_required":`Choose at least two sources.`,"admin.error.min_v_above_nominal":`The lowest voltage must not be above the nominal voltage.`,"admin.error.name_required":`Enter a name.`,"admin.error.out_of_range":`Outside the allowed range.`,"admin.error.preferred_required":`Choose the preferred source from the members.`,"admin.error.preset_needs_percent":`Presets are in percent. Enter the voltages yourself for a battery measured in volts.`,"admin.error.rated_required":`Enter the rated power, above 0 W.`,"admin.error.role_taken":`This sensor does the same job as another chosen sensor. Choose one sensor for each job.`,"admin.error.sensor_unusable":`This sensor cannot be used here. Choose a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.threshold_required":`A voltage sensor needs a threshold.`,"admin.error.tier_missing":`This tier no longer exists.`,"admin.error.tolerant_incomplete":`A tolerant cap needs both the allowed overload and how long it is allowed.`,"admin.error.value_required":`Choose a value.`,"admin.error.unknown":`Problem: {code}`,"admin.settings.advanced":`Advanced`,"admin.settings.topic.options.general":`General`,"admin.settings.topic.options.house_load":`House load`,"admin.settings.topic.options.advanced":`Timing`,"admin.settings.topic.tier.tier":`Tier`,"admin.settings.topic.tier.advanced":`Battery band and rules`,"admin.settings.topic.load.target":`Target`,"admin.settings.topic.load.action":`Shed action`,"admin.settings.topic.load.power":`Power`,"admin.settings.topic.load.advanced":`Tuning`,"admin.field.options.margin_w":`Safety margin`,"admin.field.options.nominal_v":`Nominal voltage`,"admin.field.options.battery_floor_pct":`Battery floor`,"admin.field.options.notify_targets":`Notify`,"admin.field.options.override_durations_min":`Override durations`,"admin.field.options.pause_durations_min":`Pause durations`,"admin.field.options.house_load.mode":`Source`,"admin.field.options.house_load.entity_id":`House load sensor`,"admin.field.options.restore_gap_s":`Restore gap`,"admin.field.options.settle_s":`Settle time`,"admin.field.options.slow_sensor_warn_s":`Slow sensor warning`,"admin.field.options.notify_rate_limit_s":`Notification rate limit`,"admin.field.tier.name":`Name`,"admin.field.tier.level":`Level`,"admin.field.tier.allowed_sources":`Allowed sources`,"admin.field.tier.preset":`Preset`,"admin.field.tier.shed_below":`Shed below`,"admin.field.tier.restore_above":`Restore above`,"admin.field.tier.band_applies_on":`Apply the band on`,"admin.field.tier.permission_entity":`Permission`,"admin.field.tier.surplus_min_w":`Minimum surplus`,"admin.field.tier.stale_policy":`When readings go stale`,"admin.field.load.name":`Name`,"admin.field.load.entity_id":`Target entity`,"admin.field.load.tier_id":`Tier`,"admin.field.load.order":`Order`,"admin.field.load.action":`Action`,"admin.field.load.power_entity":`Power sensor`,"admin.field.load.current_entity":`Current sensor`,"admin.field.load.rated_w":`Rated power`,"admin.field.load.surge_factor":`Surge factor`,"admin.field.load.min_on_s":`Minimum on time`,"admin.field.load.min_off_s":`Minimum off time`,"admin.field.load.related_entities":`Related entities`,"admin.field.load.override_allowed":`Allow manual override`,"admin.field.choice.house_load_mode.none":`Not used`,"admin.field.choice.house_load_mode.measured":`Measured by a sensor`,"admin.field.choice.house_load_mode.derived":`Derived from the supply`,"admin.field.choice.house_load_mode.sum_of_loads":`Sum of the managed loads`,"admin.field.choice.stale_policy.hold":`Hold the loads as they are`,"admin.field.choice.stale_policy.shed":`Shed the loads`,"admin.field.choice.tier_preset.none":`No preset`,"admin.field.choice.tier_preset.conservative":`Conservative (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Balanced (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Aggressive (45 / 60)`,"admin.field.choice.tier_preset.custom":`Custom`,"admin.field.choice.shed_action.turn_off":`Turn off`,"admin.field.choice.shed_action.set_hvac_mode":`Set the HVAC mode`,"admin.field.choice.shed_action.set_preset":`Set the preset`,"admin.field.choice.shed_action.set_temperature":`Set the temperature`,"admin.field.choice.shed_action.set_operation_mode":`Set the operation mode`,"admin.field.choice.shed_action.set_water_temperature":`Set the water temperature`,"admin.field.choice.shed_action.set_number":`Set the number`,"admin.field.choice.shed_action.set_option":`Select an option`,"admin.settings.allow_battery_hint":`A band only counts while this tier may run on the battery, and the battery is not allowed yet.`,"admin.settings.allow_battery":`Allow battery`,"admin.settings.action_value":`Value`,"admin.settings.section.options":`Site options`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Input groups`,"admin.settings.section.tiers":`Tiers`,"admin.settings.section.loads":`Loads`,"admin.settings.add_tier":`+ Add tier`,"admin.settings.add_load":`+ Add load`,"admin.settings.changed":`changed`,"admin.settings.problem":`{count} problem`,"admin.settings.problems":`{count} problems`,"admin.settings.will_be_removed":`will be removed`,"admin.settings.undo":`Undo`,"admin.settings.remove":`Remove`,"admin.settings.revert":`Revert this item`,"admin.settings.open_in_ha":`Open in Home Assistant`,"admin.settings.move_up":`Move {name} up`,"admin.settings.move_down":`Move {name} down`,"admin.settings.drag":`Drag to reorder`,"admin.settings.moved":`{name} moved to position {position}`,"admin.settings.remove_tier_title":`Remove tier {name}? It still has loads.`,"admin.settings.move_loads_to":`Move its loads to`,"admin.settings.remove_loads_too":`Remove them too`,"admin.settings.action_reset":`The target changed, so the shed action was reset.`,"admin.settings.remove_source_title":`Remove source {name}? It is still in use.`,"admin.settings.take_out_of_them":`Remove it and take it out of them`,"admin.settings.used_by_tiers":`Allowed in tiers: {names}`,"admin.settings.used_by_groups":`Member of input groups: {names}`,"admin.settings.remove_group_too":`Also remove input group {name}, which would be left with one source`,"admin.settings.row_menu":`More actions`,"admin.settings.new_tier":`New tier`,"admin.settings.new_load":`New load`,"admin.settings.sensors":`Sensors: {count}`,"admin.settings.state_map.state":`State {state}`,"admin.settings.state_map.unmapped":`Not mapped`,"admin.settings.work_out_roles":`Work out roles`,"admin.settings.reverse_direction":`Reverse direction`,"admin.settings.roles_stale":`Sensors changed — work out roles again`,"admin.settings.role.flow":`power flow`,"admin.settings.role.line_live":`line presence (on/off)`,"admin.settings.role.status":`status`,"admin.settings.role.hint":`hint`,"admin.settings.role.line_voltage":`line voltage (shows the line is live)`,"admin.settings.role.voltage":`voltage (converts between watts and amps)`,"admin.settings.role.current":`current`,"admin.settings.role.soc":`state of charge`,"admin.settings.role.battery_voltage":`battery voltage`,"admin.settings.role.battery_power":`battery power`,"admin.settings.role.capacity":`capacity`,"admin.settings.role.solar":`solar power`,"admin.settings.note.battery_voltage_dropped":`The battery voltage sensor is ignored because a state-of-charge sensor was chosen.`,"admin.settings.note.cannot_tell_apart":`Load Shedder cannot tell the two sources apart without a sensor of their own; while the input is live it assumes the tighter limit.`,"admin.settings.note.slow_sensor":`This sensor updates slowly, so a strict cap may react too late. If the inverter enforces the limit itself, set that under Breaker limit; otherwise choose a faster flow sensor.`,"admin.settings.members":`Members: {count}`,"admin.settings.suggest_failed":`Could not look up this target. Pick it again once the entity exists.`,"admin.settings.changes_region":`Unsaved changes`,"admin.settings.count":`{count} changes`,"admin.settings.count_one":`1 change`,"admin.settings.problem_count":`{count} problems`,"admin.settings.problem_count_one":`1 problem`,"admin.settings.show":`Show`,"admin.settings.discard":`Discard`,"admin.settings.save":`Save`,"admin.settings.saving":`Saving…`,"admin.settings.conflict":`This site was changed somewhere else, so your edits cannot be saved on top of it. Affected:`,"admin.settings.reload":`Reload`,"admin.settings.keep_editing":`Keep my edits for now`,"admin.settings.discard_confirm":`Discard all your unsaved changes?`,"admin.settings.leave_confirm":`Your unsaved changes stay in this browser tab. Leave this page?`,"admin.settings.remove_warning":`Removing deletes the devices, entities and history of these items:`,"admin.settings.earlier_problems":`This site has problems saved earlier. Fix them to save.`,"admin.settings.restore":`You have unsaved changes from earlier in this browser tab.`,"admin.settings.restore_action":`Restore`,"admin.settings.restore_stale":`Your earlier unsaved changes no longer fit this site and were dropped.`,"admin.settings.save_failed":`Saving failed; nothing was changed`,"admin.settings.not_back":`The site has not come back after saving (state: {state}). Check it in Home Assistant.`,"admin.settings.not_loaded":`This site is not loaded right now. Your changes are kept.`,"admin.settings.load_failed":`The site could not be read. Trying again…`,"admin.settings.reloading":`Saved. Reloading the site…`,"admin.settings.loading":`Loading the site…`,"admin.settings.entry_state.loaded":`Loaded`,"admin.settings.entry_state.setup_in_progress":`Setting up`,"admin.settings.entry_state.setup_error":`Setup failed`,"admin.settings.entry_state.setup_retry":`Waiting to retry setup`,"admin.settings.entry_state.not_loaded":`Not loaded`,"admin.settings.entry_state.failed_unload":`Unload failed`,"admin.settings.entry_state.migration_error":`Migration failed`,"admin.settings.entry_state.unload_in_progress":`Unloading`,"admin.settings.topic.source.sensors":`Name and sensors`,"admin.settings.topic.source.shared":`Shared input`,"admin.settings.topic.source.limit":`Breaker limit`,"admin.settings.topic.source.generator":`Generator control`,"admin.settings.topic.source.advanced":`Advanced`,"admin.settings.topic.input_group.members":`Name and sources`,"admin.settings.topic.input_group.input":`Input sensor`,"admin.settings.topic.input_group.mode":`Mode`,"admin.settings.topic.input_group.position":`Switch position`,"admin.field.source.name":`Name`,"admin.field.source.sensors":`Sensors`,"admin.field.source.group":`Shares an inverter input with`,"admin.field.source.cap.max_current_a":`Maximum current`,"admin.field.source.cap.max_power_w":`Maximum power`,"admin.field.source.cap.target_pct":`Target`,"admin.field.source.cap.profile":`Profile`,"admin.field.source.cap.tolerant_over_pct":`Allowed overload`,"admin.field.source.cap.tolerant_duration_s":`Allowed for`,"admin.field.source.cap.inverter_enforced":`Inverter enforces the limit`,"admin.field.source.cap.inverter_limit_entity":`Inverter limit entity`,"admin.field.source.generator.output_entity":`Start output`,"admin.field.source.generator.output_mode":`Output mode`,"admin.field.source.generator.starting":`Starting sensor`,"admin.field.source.generator.starting.state_map":`Starting sensor states`,"admin.field.source.generator.warmup_s":`Warm-up`,"admin.field.source.generator.start_soc_below":`Start when battery below`,"admin.field.source.generator.start_load_above_w":`Start when house load above`,"admin.field.source.generator.start_permission_entity":`Start permission`,"admin.field.source.generator.stop_soc_above":`Stop when battery above`,"admin.field.source.generator.stop_load_below_w":`Stop when house load below`,"admin.field.source.generator.stop_when_source_available":`Stop when this source is back`,"admin.field.source.generator.quiet_start":`Quiet hours from`,"admin.field.source.generator.quiet_end":`Quiet hours until`,"admin.field.source.generator.quiet_start_soc_below":`Quiet hours: start when battery below`,"admin.field.source.generator.quiet_start_load_above_w":`Quiet hours: start when house load above`,"admin.field.source.generator.min_run_s":`Minimum run`,"admin.field.source.generator.max_run_s":`Maximum run`,"admin.field.source.generator.cooldown_s":`Cool-down`,"admin.field.source.generator.rest_s":`Rest`,"admin.field.source.generator.fail_start_s":`Failed start after`,"admin.field.source.generator.fail_stop_s":`Failed stop after`,"admin.field.source.generator.household_may_start":`Household may start it`,"admin.field.source.flow.threshold":`Power flow threshold`,"admin.field.source.flow.sign":`Power flow direction`,"admin.field.source.flow.max_age_s":`Power flow maximum age`,"admin.field.source.evidence:line_live.threshold":`Line live threshold`,"admin.field.source.evidence:line_live.on_states":`Line live states`,"admin.field.source.evidence:line_live.max_age_s":`Line live maximum age`,"admin.field.source.evidence:hint.entity_id":`Hint sensor`,"admin.field.source.evidence:status.state_map":`Status sensor states`,"admin.field.source.evidence:hint.state_map":`Hint sensor states`,"admin.field.source.voltage.nominal_v":`Nominal voltage`,"admin.field.source.voltage.min_v":`Lowest voltage`,"admin.field.source.voltage.pf_estimate":`Power factor`,"admin.field.source.battery.power_sign":`Power direction`,"admin.field.source.battery.capacity_kwh":`Capacity`,"admin.field.source.battery.inverter_limit_w":`Inverter limit`,"admin.field.source.battery.inverter_output_entity":`Inverter output`,"admin.field.input_group.name":`Name`,"admin.field.input_group.members":`Sources`,"admin.field.input_group.input_present.entity_id":`Input sensor`,"admin.field.input_group.input_present.threshold":`Threshold`,"admin.field.input_group.input_present.on_states":`On states`,"admin.field.input_group.input_present.max_age_s":`Maximum age`,"admin.field.input_group.mode":`Mode`,"admin.field.input_group.preferred":`Preferred source`,"admin.field.input_group.position.entity_id":`Position sensor`,"admin.field.choice.cap_profile.strict":`Strict`,"admin.field.choice.cap_profile.tolerant":`Tolerant`,"admin.field.choice.output_mode.hold":`Hold`,"admin.field.choice.output_mode.pulse":`Pulse`,"admin.field.choice.sign.normal":`Normal`,"admin.field.choice.sign.reversed":`Reversed`,"admin.field.choice.group_mode.manual":`Manual`,"admin.field.choice.group_mode.ats":`Automatic transfer switch`,"admin.field.choice.status_value.connected":`Connected`,"admin.field.choice.status_value.running":`Running`,"admin.field.choice.status_value.starting":`Starting`,"admin.field.choice.status_value.off":`Off`,"admin.settings.add_source":`+ Add power source`,"admin.settings.source_kind":`What kind of power source?`,"admin.field.choice.source_kind.grid":`Grid`,"admin.field.choice.source_kind.generator":`Generator`,"admin.field.choice.source_kind.battery":`Battery`,"admin.field.choice.source_kind.solar":`Solar`,"admin.settings.breaker_size":`Breaker size`,"admin.settings.shares_input_with":`Shares an inverter input with`,"admin.settings.shares_none":`Does not share`,"admin.settings.can_start":`Load Shedder can start it`,"admin.settings.output_entity":`Start output`,"admin.settings.may_start":`Household may start it`,"admin.settings.input_sensor":`Sensor that shows the shared input is live`,"admin.settings.position_map":`Which source is connected in each state`,"admin.settings.use_map":`Use this map`,"admin.settings.working":`Working out the roles…`,"admin.settings.add_to_changes":`Add to changes`,"admin.settings.new_source":`New power source`,"admin.settings.new_group":`New input group`,"admin.error.infer_failed":`Load Shedder could not work this out. Try again.`,"admin.error.other_source_edited":`{name} has unsaved changes — save or revert them first.`,"admin.settings.add_group":`+ Add input group`,"admin.settings.shared.none":`Does not share an input`,"admin.settings.shared.join":`Join {name}`,"admin.settings.shared.form":`Share with {name}`,"admin.settings.group_must_go":`Leaving leaves this input group with one source, so the group has to go too.`,"admin.settings.remove_group":`Remove the group`,"admin.settings.position_sensor":`Sensor that shows which source is connected`,"admin.setup.title":`Finish setup`,"admin.setup.count":`· {done} of {total} done`,"admin.setup.step_sources":`Add power sources`,"admin.setup.step_problems":`Fix problems`,"admin.setup.step_tiers":`Create tiers`,"admin.setup.step_loads":`Add loads`,"admin.setup.step_monitor":`Turn off monitor only`,"admin.setup.about_sources":`where the house gets its power`,"admin.setup.about_tiers":`groups that switch off together`,"admin.setup.about_loads":`the devices Load Shedder switches`,"admin.setup.about_monitor":`let Load Shedder switch devices`,"admin.setup.sources_count":`Sources: {n}`,"admin.setup.fix":`Fix`,"admin.setup.fix_item":`Fix {name}`,"admin.setup.start":`Start`,"admin.setup.turn_off":`Turn off`,"admin.power.title":`Power now`,"admin.power.w":`{value} W`,"admin.power.kw":`{value} kW`,"admin.power.v":`{value} V`,"admin.power.unknown":`Can't tell which source supplies the house`,"admin.power.of_a_breaker":`{used} A of {target} A breaker target`,"admin.power.of_a_inverter":`{used} A of {target} A inverter limit`,"admin.power.of_w_breaker":`{used} W of {target} W breaker target`,"admin.power.of_w_inverter":`{used} W of {target} W inverter limit`,"admin.shedding.title":`Shedding`,"admin.shedding.none":`Nothing switched off`,"admin.shedding.switched_off":`Devices switched off: {n}`,"admin.shedding.monitor_only":`Monitor only`,"admin.status.monitor_only":`monitor only`,"admin.setup.start_step":`Start: {step}`,"admin.setup.turn_off_monitor":`Turn off monitor only`,"admin.source.cant_tell":`Can't tell: no sensor shows it`,"admin.source.not_live":`Not live`,"admin.source.live":`Live`,"admin.source.problem":`Problem`,"admin.battery.percent":`{soc} %`,"admin.generator.start":`Start`,"admin.generator.stop":`Stop`,"admin.generator.start_named":`Start {name}`,"admin.generator.stop_named":`Stop {name}`,"admin.action.clear_failed_start_named":`Clear failed start: {name}`,"admin.action.clear_lockout_named":`Clear lockout: {name}`,"admin.load.back_in":`back in about {eta}`,"admin.load.why":`Why`,"admin.tiers.title":`Tiers and loads`,"admin.tiers.create":`Create a tier`,"admin.details.title":`Details`,"admin.details.subtitle":`How Load Shedder decided`,"admin.details.supply_value":`{source}: {evidence}`,"admin.details.also_possible":`Also possible`,"admin.details.none":`None`,"admin.details.room":`{name} room`,"admin.details.room_left":`{room} left`,"admin.details.room_target":`{room} left before the {target} target`,"admin.details.battery":`Battery`,"admin.details.readings":`Readings update`,"admin.details.every_min":`about every {n} min`,"admin.details.every_s":`about every {n} s`,"admin.details.limit":`Active limit: {value}`,"admin.supply.removed":`Removed device or source`,"admin.details.room_over":`over by {room}`,"admin.details.room_over_target":`over by {room} past the {target} target`,"admin.row.sensors.one":`{count} sensor`,"admin.row.sensors.other":`{count} sensors`,"admin.row.devices.one":`{count} device`,"admin.row.devices.other":`{count} devices`,"admin.row.band":`Off below {shed} {unit} battery, back on above {restore} {unit}`,"admin.row.runs_on":`runs on {names}`,"admin.row.no_sources":`No sources yet`,"admin.row.no_device":`No device chosen yet`},ar:{"common.not_set_up":`Load Shedder غير مُعدّ`,"common.site_missing":`لم يُعثر على الموقع المحدد`,"common.several_sites":`يوجد أكثر من موقع. يُعرض الأول؛ اختر موقعًا من إعدادات البطاقة.`,"common.showing_site":`المعروض: {name}.`,"common.error":`فشل الإجراء: {message}`,"common.error_generic":`فشل الإجراء`,"duration.min":`{n} د`,"duration.hour":`{n} س`,"duration.hour_min":`{h} س {m} د`,"supply.title":`التغذية`,"supply.runtime":`يتبقى نحو {hours}`,"supply.runtime_none":`يتبقى أقل من دقيقة`,"supply.monitor_only":`المراقبة فقط: لا يتم فصل أي حمل`,"shedding.title":`فصل الأحمال`,"shedding.mode":`وضع فصل الأحمال`,"shedding.on":`يعمل`,"shedding.off":`متوقف`,"shedding.off_for":`متوقف {duration}`,"shedding.tiers_off":`مستويات مفصولة: {n}`,"shedding.status_supply":`يعمل على {supply}`,"shedding.supply_unknown":`التغذية غير متاحة`,"shedding.limit_pct":`{pct} % من الحد`,"shedding.limit_unknown":`الحد غير معروف`,"shedding.meter_name":`حمل التغذية`,"shedding.paused_until":`متوقف مؤقتًا حتى {time}`,"shedding.paused_open":`متوقف مؤقتًا حتى إعادة التفعيل`,"shedding.paused":`متوقف مؤقتًا`,"shedding.pause_unavailable":`الإيقاف المؤقت غير متاح الآن`,"tiers.title":`المستويات`,"tiers.level":`المستوى {level}`,"tiers.state.on":`متصل`,"tiers.state.switched_off":`مفصول`,"tiers.state.overload_only":`فقط عند الحمل الزائد`,"tiers.state.unknown":`غير معروف`,"tiers.back":`يُعاد وصله خلال نحو {eta}`,"tiers.order":`· يُفصل بدءًا من المستوى {level} فما فوق`,"tiers.turned_off_by":`أوقفه {name} عند {time}`,"tiers.turned_off_at":`أُوقف عند {time}`,"tiers.devices":`الأحمال في {name}`,"tiers.switch":`فصل عند انخفاض البطارية: {name}`,"tiers.refuses":`تبقى مفصولة عند الحاجة: {names}`,"tiers.empty_heading":`لم يتم إعداد Load Shedder بعد`,"tiers.empty_text":`اطلب من مدير Home Assistant إعداده.`,"tiers.empty_text_admin":`أضف مصادر الطاقة والمستويات والأحمال من لوحة الإدارة.`,"tiers.open_admin":`فتح لوحة الإدارة`,"state.on":`يعمل`,"state.shed":`مفصول`,"state.restoring":`تتم إعادة الوصل`,"state.override":`تجاوز`,"state.locked_out":`مقفل`,"state.unmanaged":`غير مُدار`,"state.undetermined":`غير محدد`,"state.unavailable":`غير متاح`,"load.turn_on_now":`تشغيل الآن`,"load.turn_on_now_named":`تشغيل الآن · {duration}، {name}`,"load.requested":`تم الطلب…`,"load.state_kept_on":`مُبقى موصولًا`,"load.state_kept_off":`مُبقى مفصولًا`,"load.cancel":`إلغاء`,"load.cancel_named":`إلغاء: يعود {name} إلى الوضع التلقائي`,"load.kept_on_until":`مُبقى موصولًا حتى {time}`,"load.override_unavailable":`التجاوز غير متاح`,"override.automatic":`تلقائي`,"override.keep_on":`إبقاؤه مشغّلًا {duration}`,"override.keep_off":`إبقاؤه متوقفًا`,"generator.start":`تشغيل المولّد`,"generator.stop":`إيقاف المولّد`,"generator.state.idle":`خامل`,"generator.state.start_requested":`طُلب التشغيل`,"generator.state.starting":`جارٍ بدء التشغيل`,"generator.state.running":`قيد التشغيل`,"generator.state.cooldown":`قيد التبريد`,"generator.state.failed":`فشل`,"generator.state.unavailable":`غير متاح`,"banner.connection_lost":`انقطع الاتصال`,"banner.reload_needed":`تم تحديث التكامل. أعد تحميل هذه الصفحة.`,"banner.reload":`إعادة التحميل`,"panel.site":`الموقع`,"panel.admin":`لوحة الإدارة`,"panel.title_site":`Load Shedder · {site}`,"panel.menu":`القائمة`,"panel.connecting":`جارٍ الاتصال بالتحديثات الحية…`,"card.site":`الموقع`,"card.title":`العنوان`,"card.show_generators":`إظهار المولّدات`,"card.show_pause":`إظهار التحكم بالإيقاف المؤقت`,"card.show_tiers":`إظهار المستويات`,"admin.site":`الموقع`,"admin.sites_empty":`لا توجد مواقع مُعدّة`,"admin.not_admin":`هذه اللوحة للمشرفين فقط`,"admin.title":`Load Shedder`,"admin.nav.overview":`نظرة عامة`,"admin.nav.activity":`النشاط`,"admin.nav.back":`رجوع`,"admin.nav.set_up":`للإعداد`,"admin.section.sources.intro":`من أين يحصل المنزل على الطاقة، والمداخل التي تتشاركها المصادر.`,"admin.section.tiers.intro":`مجموعات أجهزة تُفصل معًا، بالترتيب.`,"admin.section.loads.intro":`الأجهزة التي يفصلها Load Shedder، حسب المستوى.`,"admin.section.options.intro":`إعدادات الموقع بأكمله.`,"admin.menu.more":`مزيد من الإجراءات`,"admin.menu.export":`تصدير الإعدادات`,"admin.menu.release_all":`رفع الفصل عن كل الأجهزة المفصولة`,"admin.check.supply":`التغذية`,"admin.check.tier":`مستوى الأولوية`,"admin.check.guard":`حماية الحمل الزائد`,"admin.check.restore":`إعادة الوصل`,"admin.check.lockout":`القفل`,"admin.check.override":`التجاوز`,"admin.check.release":`رفع الفصل`,"admin.check.monitor_only":`المراقبة فقط`,"admin.result.ok":`سليم`,"admin.result.blocks":`يمنع`,"admin.result.info":`ملاحظة`,"admin.why.title":`لماذا الآن`,"admin.why.eta":`متوقع {time}`,"admin.source.title":`المصادر`,"admin.source.starting":`جارٍ بدء التشغيل`,"admin.action.release_all":`رفع الفصل عن الكل`,"admin.action.cancel_release":`إلغاء رفع الفصل`,"admin.action.monitor_only_on":`تشغيل وضع المراقبة فقط`,"admin.action.monitor_only_off":`إيقاف وضع المراقبة فقط`,"admin.action.clear_lockout":`مسح القفل`,"admin.action.clear_failed_start":`مسح فشل التشغيل`,"admin.action.confirm":`تأكيد`,"admin.action.cancel":`إلغاء`,"admin.confirm.release_all":`رفع الفصل عن كل الأحمال المفصولة؟ تتم إعادة وصلها تباعًا، وقد يحدث حمل زائد على التغذية.`,"admin.confirm.monitor_only_on":`تشغيل وضع المراقبة فقط؟ لن يُفصل أي حمل أو يُوصل حتى تُوقفه.`,"admin.confirm.monitor_only_off":`إيقاف وضع المراقبة فقط؟ ستُفصل الأحمال وتُوصل من جديد.`,"admin.banner.removed":`أُزيل هذا الموقع. اختر موقعًا آخر.`,"admin.banner.site_not_loaded":`الموقع المطلوب غير محمّل. يُعرض الموقع الأول بدلًا منه.`,"admin.banner.render_error":`تعذّر عرض هذه الواجهة. استخدم إجراءات load_shedder.* في أدوات المطور بدلًا منها.`,"admin.empty.sources":`لا توجد مصادر`,"admin.empty.tiers":`لا توجد مستويات أولوية`,"admin.empty.checks":`لا توجد فحوصات`,"admin.trace.filter.all":`الكل`,"admin.trace.filter.applied":`تم`,"admin.trace.filter.would":`كان سيُنفَّذ`,"admin.trace.filter.refused":`مرفوض`,"admin.trace.filter.failed":`فشل`,"admin.export.title":`تصدير الإعدادات`,"admin.export.failed":`فشل التصدير: {message}`,"admin.supply.candidates":`المصادر المرشحة: {names}`,"admin.supply.evidence":`الدلائل: {text}`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.over_target":`فوق الهدف`,"admin.source.over_cap":`فوق الحد الفعّال`,"admin.tier.level":`الرتبة {level}`,"admin.load.tier_missing":`مستوى الأولوية مفقود`,"admin.load.why_toggle":`لماذا الآن: {name}`,"admin.trace.filter_target":`الجهاز أو المصدر`,"admin.trace.filter_outcome":`النتيجة`,"admin.trace.target_removed":`جهاز أو مصدر محذوف`,"admin.trace.show_forget":`عرض الإدخالات الداخلية`,"admin.trace.action.shed":`تم فصل {target}`,"admin.trace.action.restore":`أُعيد وصل {target}`,"admin.trace.action.gen_start":`تم تشغيل {target}`,"admin.trace.action.gen_stop":`تم إيقاف {target}`,"admin.trace.action.forget":`{target}: تم نسيان الحالة`,"admin.trace.action.tier_off":`{target}: تم إيقاف فصل الأحمال`,"admin.trace.action.tier_on":`{target}: أُعيد تفعيل فصل الأحمال`,"admin.trace.action.floor_reset":`{target}: إعادة ضبط الحد الأدنى للبطارية`,"admin.section.activity.intro":`ما فعله Load Shedder ولماذا. الأحدث أولاً.`,"admin.trace.day.today":`اليوم`,"admin.trace.day.yesterday":`أمس`,"admin.trace.empty.nothing.title":`لا نشاط بعد`,"admin.trace.empty.nothing.text":`تظهر القرارات هنا عندما ينفّذ Load Shedder إجراءً أو كان سينفّذه. المراقبة فقط تسجّل ما كان سيفعله.`,"admin.trace.empty.none.title":`لا شيء يطابق هذه المرشّحات`,"admin.trace.empty.none.text":`غيّر المرشّحات لرؤية المزيد مما فعله Load Shedder.`,"admin.trace.show_all":`عرض الكل`,"admin.confirm.title":`تأكيد`,"admin.sites_loading":`جارٍ تحميل المواقع…`,"admin.field.default":`(افتراضي)`,"admin.field.not_a_number":`أدخل رقمًا.`,"admin.field.not_a_time":`أدخل وقتًا مثل ٢٢:٠٠.`,"admin.field.remove_value":`إزالة {value}`,"admin.field.add_value":`إضافة`,"admin.field.none":`غير محدد`,"admin.field.on":`مفعّل`,"admin.field.off":`معطّل`,"admin.picker.search":`ابحث بالاسم أو معرّف الكيان`,"admin.picker.no_match":`لا يوجد كيان مطابق.`,"admin.picker.narrow":`اكتب لتضييق القائمة`,"admin.picker.used_by":`مستخدم في {name}`,"admin.picker.missing":`مفقود`,"admin.picker.remove":`إزالة {name}`,"admin.live.unavailable":`غير متاح`,"admin.error.action_required":`اختر ما يُفعل عند فصل هذا الحمل.`,"admin.error.allowed_sources_required":`اختر مصدرًا واحدًا على الأقل.`,"admin.error.band_hysteresis":`يجب أن تكون قيمة "إعادة الوصل فوق" أعلى من قيمة "الفصل تحت".`,"admin.error.band_incomplete":`أدخل القيمتين معًا أو اتركهما فارغتين.`,"admin.error.battery_exists":`للموقع بطارية بالفعل.`,"admin.error.battery_level_required":`اختر مستشعر حالة الشحن أو مستشعر الجهد.`,"admin.error.cap_required":`أدخل أقصى تيار أو أقصى قدرة.`,"admin.error.entity_in_use":`حمل آخر يدير هذا الكيان بالفعل.`,"admin.error.evidence_required":`اختر مستشعرًا واحدًا على الأقل يدل على وجود الكهرباء: مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.hold_needs_switch":`الوضع المستمر يحتاج إلى مخرج من نوع مفتاح أو مدخل بوليني. اختر واحدًا منهما أو انتقل إلى وضع النبضة.`,"admin.error.house_load_entity_required":`اختر مستشعر حمل المنزل.`,"admin.error.invalid_duration":`أدخل عدد دقائق صحيحًا أكبر من 0.`,"admin.error.invalid_format":`هذه القيمة غير صالحة.`,"admin.error.invalid_position_map":`اربط كل حالة بأحد الأعضاء.`,"admin.error.invalid_state_map":`استخدم القيم connected أو running أو starting أو off فقط، في قائمة أزواج بالشكل حالة: قيمة.`,"admin.error.level_in_use":`لمستوى أولوية آخر هذه الرتبة بالفعل.`,"admin.error.member_in_other_group":`يمكن أن يكون المصدر في مجموعة واحدة فقط.`,"admin.error.members_required":`اختر مصدرين على الأقل.`,"admin.error.min_v_above_nominal":`يجب ألا يزيد أدنى جهد على الجهد الاسمي.`,"admin.error.name_required":`أدخل اسمًا.`,"admin.error.out_of_range":`خارج النطاق المسموح.`,"admin.error.preferred_required":`اختر المصدر المفضّل من بين الأعضاء.`,"admin.error.preset_needs_percent":`قيم الضبط المسبق بالنسبة المئوية. أدخل قيم الجهد بنفسك إذا كانت البطارية تُقاس بالفولت.`,"admin.error.rated_required":`أدخل القدرة المقنّنة، أعلى من 0 W.`,"admin.error.role_taken":`هذا المستشعر يؤدي الوظيفة نفسها التي يؤديها مستشعر آخر مختار. اختر مستشعرًا واحدًا لكل وظيفة.`,"admin.error.sensor_unusable":`لا يمكن استخدام هذا المستشعر هنا. اختر مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.threshold_required":`مستشعر الجهد يحتاج إلى عتبة.`,"admin.error.tier_missing":`مستوى الأولوية هذا لم يعد موجودًا.`,"admin.error.tolerant_incomplete":`الحد المتسامح يحتاج إلى الحمل الزائد المسموح ومدة السماح به معًا.`,"admin.error.value_required":`اختر قيمة.`,"admin.error.unknown":`مشكلة: {code}`,"admin.settings.advanced":`متقدم`,"admin.settings.topic.options.general":`عام`,"admin.settings.topic.options.house_load":`حمل المنزل`,"admin.settings.topic.options.advanced":`التوقيت`,"admin.settings.topic.tier.tier":`مستوى الأولوية`,"admin.settings.topic.tier.advanced":`نطاق البطارية والقواعد`,"admin.settings.topic.load.target":`الهدف`,"admin.settings.topic.load.action":`إجراء الفصل`,"admin.settings.topic.load.power":`القدرة`,"admin.settings.topic.load.advanced":`الضبط`,"admin.field.options.margin_w":`هامش الأمان`,"admin.field.options.nominal_v":`الجهد الاسمي`,"admin.field.options.battery_floor_pct":`الحد الأدنى للبطارية`,"admin.field.options.notify_targets":`خدمات الإشعار`,"admin.field.options.override_durations_min":`مدد التجاوز`,"admin.field.options.pause_durations_min":`مدد الإيقاف المؤقت`,"admin.field.options.house_load.mode":`المصدر`,"admin.field.options.house_load.entity_id":`مستشعر حمل المنزل`,"admin.field.options.restore_gap_s":`الفاصل بين عمليات إعادة الوصل`,"admin.field.options.settle_s":`مدة الاستقرار`,"admin.field.options.slow_sensor_warn_s":`تحذير المستشعر البطيء`,"admin.field.options.notify_rate_limit_s":`حد معدل الإشعارات`,"admin.field.tier.name":`الاسم`,"admin.field.tier.level":`الرتبة`,"admin.field.tier.allowed_sources":`المصادر المسموحة`,"admin.field.tier.preset":`الضبط المسبق`,"admin.field.tier.shed_below":`الفصل تحت`,"admin.field.tier.restore_above":`إعادة الوصل فوق`,"admin.field.tier.band_applies_on":`تطبيق النطاق على`,"admin.field.tier.permission_entity":`الإذن`,"admin.field.tier.surplus_min_w":`أدنى فائض`,"admin.field.tier.stale_policy":`عندما تصبح القراءات قديمة`,"admin.field.load.name":`الاسم`,"admin.field.load.entity_id":`الكيان المستهدف`,"admin.field.load.tier_id":`مستوى الأولوية`,"admin.field.load.order":`الترتيب`,"admin.field.load.action":`الإجراء`,"admin.field.load.power_entity":`مستشعر القدرة`,"admin.field.load.current_entity":`مستشعر التيار`,"admin.field.load.rated_w":`القدرة المقنّنة`,"admin.field.load.surge_factor":`معامل الإقلاع`,"admin.field.load.min_on_s":`أقل مدة وصل`,"admin.field.load.min_off_s":`أقل مدة إيقاف`,"admin.field.load.related_entities":`الكيانات المرتبطة`,"admin.field.load.override_allowed":`السماح بالتجاوز اليدوي`,"admin.field.choice.house_load_mode.none":`غير مستخدم`,"admin.field.choice.house_load_mode.measured":`مقيس بمستشعر`,"admin.field.choice.house_load_mode.derived":`مشتق من التغذية`,"admin.field.choice.house_load_mode.sum_of_loads":`مجموع الأحمال المُدارة`,"admin.field.choice.stale_policy.hold":`إبقاء الأحمال كما هي`,"admin.field.choice.stale_policy.shed":`فصل الأحمال`,"admin.field.choice.tier_preset.none":`بدون ضبط مسبق`,"admin.field.choice.tier_preset.conservative":`متحفظ (25 / 40)`,"admin.field.choice.tier_preset.balanced":`متوازن (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`جريء (45 / 60)`,"admin.field.choice.tier_preset.custom":`مخصّص`,"admin.field.choice.shed_action.turn_off":`إيقاف`,"admin.field.choice.shed_action.set_hvac_mode":`ضبط وضع التكييف`,"admin.field.choice.shed_action.set_preset":`تطبيق الضبط المسبق`,"admin.field.choice.shed_action.set_temperature":`ضبط درجة الحرارة`,"admin.field.choice.shed_action.set_operation_mode":`ضبط وضع التشغيل`,"admin.field.choice.shed_action.set_water_temperature":`ضبط درجة حرارة الماء`,"admin.field.choice.shed_action.set_number":`ضبط الرقم`,"admin.field.choice.shed_action.set_option":`اختيار خيار`,"admin.settings.allow_battery_hint":`لا يُحتسب النطاق إلا عندما يُسمح لهذا المستوى بالعمل على البطارية، والبطارية غير مسموحة بعد.`,"admin.settings.allow_battery":`السماح بالبطارية`,"admin.settings.action_value":`القيمة`,"admin.settings.section.options":`إعدادات الموقع`,"admin.settings.section.sources":`المصادر`,"admin.settings.section.input_groups":`مجموعات المدخل`,"admin.settings.section.tiers":`مستويات الأولوية`,"admin.settings.section.loads":`الأحمال`,"admin.settings.add_tier":`+ إضافة مستوى أولوية`,"admin.settings.add_load":`+ إضافة حمل`,"admin.settings.changed":`معدّل`,"admin.settings.problem":`{count} مشكلة`,"admin.settings.problems":`{count} مشكلات`,"admin.settings.will_be_removed":`سيُحذف`,"admin.settings.undo":`تراجع`,"admin.settings.remove":`حذف`,"admin.settings.revert":`التراجع عن تعديلات هذا العنصر`,"admin.settings.open_in_ha":`فتح في Home Assistant`,"admin.settings.move_up":`نقل {name} إلى الأعلى`,"admin.settings.move_down":`نقل {name} إلى الأسفل`,"admin.settings.drag":`اسحب لإعادة الترتيب`,"admin.settings.moved":`نُقل {name} إلى الموضع {position}`,"admin.settings.remove_tier_title":`حذف مستوى الأولوية {name}؟ ما زالت فيه أحمال.`,"admin.settings.move_loads_to":`نقل أحماله إلى`,"admin.settings.remove_loads_too":`حذفها أيضًا`,"admin.settings.action_reset":`تغيّر الهدف، لذلك أُعيد ضبط إجراء الفصل.`,"admin.settings.remove_source_title":`حذف المصدر {name}؟ ما زال قيد الاستخدام.`,"admin.settings.take_out_of_them":`حذفه وإخراجه منها`,"admin.settings.used_by_tiers":`مسموح في مستويات الأولوية: {names}`,"admin.settings.used_by_groups":`عضو في مجموعات المدخل: {names}`,"admin.settings.remove_group_too":`حذف مجموعة مدخل {name} أيضًا، إذ سيبقى فيها مصدر واحد`,"admin.settings.row_menu":`إجراءات إضافية`,"admin.settings.new_tier":`مستوى أولوية جديد`,"admin.settings.new_load":`حمل جديد`,"admin.settings.sensors":`المستشعرات: {count}`,"admin.settings.state_map.state":`الحالة {state}`,"admin.settings.state_map.unmapped":`غير مرتبطة`,"admin.settings.work_out_roles":`استنتاج الأدوار`,"admin.settings.reverse_direction":`عكس الاتجاه`,"admin.settings.roles_stale":`تغيّرت المستشعرات — استنتج الأدوار مرة أخرى`,"admin.settings.role.flow":`تدفق القدرة`,"admin.settings.role.line_live":`وجود الجهد على الخط (تشغيل/إيقاف)`,"admin.settings.role.status":`الحالة`,"admin.settings.role.hint":`تلميح`,"admin.settings.role.line_voltage":`جهد الخط (يدل على أن الخط مكهرب)`,"admin.settings.role.voltage":`الجهد (للتحويل بين الواط والأمبير)`,"admin.settings.role.current":`التيار`,"admin.settings.role.soc":`حالة الشحن`,"admin.settings.role.battery_voltage":`جهد البطارية`,"admin.settings.role.battery_power":`قدرة البطارية`,"admin.settings.role.capacity":`السعة`,"admin.settings.role.solar":`القدرة الشمسية`,"admin.settings.note.battery_voltage_dropped":`تم تجاهل مستشعر جهد البطارية لأنك اخترت مستشعر حالة الشحن.`,"admin.settings.note.cannot_tell_apart":`لا يستطيع Load Shedder التمييز بين المصدرين دون مستشعر خاص بكل منهما؛ وما دام المدخل حيًّا فإنه يفترض الحد الأضيق.`,"admin.settings.note.slow_sensor":`يُحدَّث هذا المستشعر ببطء، لذا قد يتأخر الحد الصارم في التفاعل. إذا كان العاكس يفرض الحد بنفسه، فاضبط ذلك ضمن حد القاطع؛ وإلا فاختر مستشعر تدفق أسرع.`,"admin.settings.members":`الأعضاء: {count}`,"admin.settings.suggest_failed":`تعذّر البحث عن هذا الهدف. اخترْه مجددًا بعد أن يصبح الكيان موجودًا.`,"admin.settings.changes_region":`تغييرات غير محفوظة`,"admin.settings.count":`{count} تغييرات`,"admin.settings.count_one":`تغيير واحد`,"admin.settings.problem_count":`{count} مشكلات`,"admin.settings.problem_count_one":`مشكلة واحدة`,"admin.settings.show":`عرض`,"admin.settings.discard":`تجاهل`,"admin.settings.save":`حفظ`,"admin.settings.saving":`جارٍ الحفظ…`,"admin.settings.conflict":`تم تغيير هذا الموقع من مكان آخر، لذا لا يمكن حفظ تعديلاتك فوقه. المتأثر:`,"admin.settings.reload":`إعادة التحميل`,"admin.settings.keep_editing":`إبقاء تعديلاتي الآن`,"admin.settings.discard_confirm":`هل تريد تجاهل جميع التغييرات غير المحفوظة؟`,"admin.settings.leave_confirm":`تبقى تغييراتك غير المحفوظة في علامة تبويب المتصفح هذه. هل تريد مغادرة الصفحة؟`,"admin.settings.remove_warning":`يؤدي الحذف إلى مسح الأجهزة والكيانات والسجل الخاصة بهذه العناصر:`,"admin.settings.earlier_problems":`في هذا الموقع مشكلات محفوظة سابقًا. أصلحها لتتمكن من الحفظ.`,"admin.settings.restore":`لديك تغييرات غير محفوظة من وقت سابق في علامة تبويب المتصفح هذه.`,"admin.settings.restore_action":`استرجاع`,"admin.settings.restore_stale":`لم تعد تغييراتك السابقة غير المحفوظة مناسبة لهذا الموقع فتم تجاهلها.`,"admin.settings.save_failed":`فشل الحفظ؛ لم يتغير شيء`,"admin.settings.not_back":`لم يعد الموقع بعد الحفظ (الحالة: {state}). تحقق منه في Home Assistant.`,"admin.settings.not_loaded":`هذا الموقع غير محمّل حاليًا. تعديلاتك محفوظة.`,"admin.settings.load_failed":`تعذّرت قراءة الموقع. جارٍ إعادة المحاولة…`,"admin.settings.reloading":`تم الحفظ. جارٍ إعادة تحميل الموقع…`,"admin.settings.loading":`جارٍ تحميل الموقع…`,"admin.settings.entry_state.loaded":`محمّل`,"admin.settings.entry_state.setup_in_progress":`قيد الإعداد`,"admin.settings.entry_state.setup_error":`فشل الإعداد`,"admin.settings.entry_state.setup_retry":`بانتظار إعادة محاولة الإعداد`,"admin.settings.entry_state.not_loaded":`غير محمّل`,"admin.settings.entry_state.failed_unload":`فشل التفريغ`,"admin.settings.entry_state.migration_error":`فشل الترحيل`,"admin.settings.entry_state.unload_in_progress":`قيد التفريغ`,"admin.settings.topic.source.sensors":`الاسم والمستشعرات`,"admin.settings.topic.source.shared":`المدخل المشترك`,"admin.settings.topic.source.limit":`حد القاطع`,"admin.settings.topic.source.generator":`التحكم بالمولّد`,"admin.settings.topic.source.advanced":`متقدم`,"admin.settings.topic.input_group.members":`الاسم والمصادر`,"admin.settings.topic.input_group.input":`مستشعر المدخل`,"admin.settings.topic.input_group.mode":`الوضع`,"admin.settings.topic.input_group.position":`وضع المفتاح`,"admin.field.source.name":`الاسم`,"admin.field.source.sensors":`المستشعرات`,"admin.field.source.group":`يشارك مدخل العاكس مع`,"admin.field.source.cap.max_current_a":`أقصى تيار`,"admin.field.source.cap.max_power_w":`أقصى قدرة`,"admin.field.source.cap.target_pct":`الهدف`,"admin.field.source.cap.profile":`النمط`,"admin.field.source.cap.tolerant_over_pct":`الحمل الزائد المسموح`,"admin.field.source.cap.tolerant_duration_s":`مسموح لمدة`,"admin.field.source.cap.inverter_enforced":`العاكس يفرض الحد`,"admin.field.source.cap.inverter_limit_entity":`كيان حد العاكس`,"admin.field.source.generator.output_entity":`مخرج التشغيل`,"admin.field.source.generator.output_mode":`وضع المخرج`,"admin.field.source.generator.starting":`مستشعر بدء التشغيل`,"admin.field.source.generator.starting.state_map":`حالات مستشعر بدء التشغيل`,"admin.field.source.generator.warmup_s":`فترة الإحماء`,"admin.field.source.generator.start_soc_below":`التشغيل عند هبوط البطارية عن`,"admin.field.source.generator.start_load_above_w":`التشغيل عند ارتفاع حمل المنزل عن`,"admin.field.source.generator.start_permission_entity":`إذن التشغيل`,"admin.field.source.generator.stop_soc_above":`الإيقاف عند ارتفاع البطارية عن`,"admin.field.source.generator.stop_load_below_w":`الإيقاف عند هبوط حمل المنزل عن`,"admin.field.source.generator.stop_when_source_available":`الإيقاف عند عودة هذا المصدر`,"admin.field.source.generator.quiet_start":`ساعات الهدوء من`,"admin.field.source.generator.quiet_end":`ساعات الهدوء حتى`,"admin.field.source.generator.quiet_start_soc_below":`ساعات الهدوء: التشغيل عند هبوط البطارية عن`,"admin.field.source.generator.quiet_start_load_above_w":`ساعات الهدوء: التشغيل عند ارتفاع حمل المنزل عن`,"admin.field.source.generator.min_run_s":`أقل مدة تشغيل`,"admin.field.source.generator.max_run_s":`أقصى مدة تشغيل`,"admin.field.source.generator.cooldown_s":`مدة التبريد`,"admin.field.source.generator.rest_s":`الراحة`,"admin.field.source.generator.fail_start_s":`فشل التشغيل بعد`,"admin.field.source.generator.fail_stop_s":`فشل الإيقاف بعد`,"admin.field.source.generator.household_may_start":`يُسمح لأفراد المنزل بتشغيله`,"admin.field.source.flow.threshold":`عتبة تدفق القدرة`,"admin.field.source.flow.sign":`اتجاه تدفق القدرة`,"admin.field.source.flow.max_age_s":`أقصى عمر لقراءة التدفق`,"admin.field.source.evidence:line_live.threshold":`عتبة وجود الخط`,"admin.field.source.evidence:line_live.on_states":`حالات وجود الخط`,"admin.field.source.evidence:line_live.max_age_s":`أقصى عمر لقراءة الخط`,"admin.field.source.evidence:hint.entity_id":`مستشعر التلميح`,"admin.field.source.evidence:status.state_map":`حالات مستشعر الحالة`,"admin.field.source.evidence:hint.state_map":`حالات مستشعر التلميح`,"admin.field.source.voltage.nominal_v":`الجهد الاسمي`,"admin.field.source.voltage.min_v":`أدنى جهد`,"admin.field.source.voltage.pf_estimate":`معامل القدرة`,"admin.field.source.battery.power_sign":`اتجاه القدرة`,"admin.field.source.battery.capacity_kwh":`السعة`,"admin.field.source.battery.inverter_limit_w":`حد العاكس`,"admin.field.source.battery.inverter_output_entity":`خرج العاكس`,"admin.field.input_group.name":`الاسم`,"admin.field.input_group.members":`المصادر`,"admin.field.input_group.input_present.entity_id":`مستشعر المدخل`,"admin.field.input_group.input_present.threshold":`العتبة`,"admin.field.input_group.input_present.on_states":`حالات التشغيل`,"admin.field.input_group.input_present.max_age_s":`أقصى عمر للقراءة`,"admin.field.input_group.mode":`الوضع`,"admin.field.input_group.preferred":`المصدر المفضّل`,"admin.field.input_group.position.entity_id":`مستشعر الوضع`,"admin.field.choice.cap_profile.strict":`صارم`,"admin.field.choice.cap_profile.tolerant":`متسامح`,"admin.field.choice.output_mode.hold":`مستمر`,"admin.field.choice.output_mode.pulse":`نبضة`,"admin.field.choice.sign.normal":`عادي`,"admin.field.choice.sign.reversed":`معكوس`,"admin.field.choice.group_mode.manual":`يدوي`,"admin.field.choice.group_mode.ats":`مفتاح تحويل تلقائي`,"admin.field.choice.status_value.connected":`متصل`,"admin.field.choice.status_value.running":`يعمل`,"admin.field.choice.status_value.starting":`يبدأ`,"admin.field.choice.status_value.off":`متوقف`,"admin.settings.add_source":`+ إضافة مصدر طاقة`,"admin.settings.source_kind":`ما نوع مصدر الطاقة؟`,"admin.field.choice.source_kind.grid":`الشبكة`,"admin.field.choice.source_kind.generator":`المولّد`,"admin.field.choice.source_kind.battery":`البطارية`,"admin.field.choice.source_kind.solar":`الطاقة الشمسية`,"admin.settings.breaker_size":`سعة القاطع`,"admin.settings.shares_input_with":`يشارك مدخل العاكس مع`,"admin.settings.shares_none":`لا يشارك`,"admin.settings.can_start":`يستطيع Load Shedder تشغيله`,"admin.settings.output_entity":`مخرج التشغيل`,"admin.settings.may_start":`يُسمح لأفراد المنزل بتشغيله`,"admin.settings.input_sensor":`مستشعر يبيّن أن المدخل المشترك موصول`,"admin.settings.position_map":`أي مصدر موصول في كل حالة`,"admin.settings.use_map":`استخدام هذه الخريطة`,"admin.settings.working":`جارٍ استنتاج الأدوار…`,"admin.settings.add_to_changes":`إضافة إلى التغييرات`,"admin.settings.new_source":`مصدر طاقة جديد`,"admin.settings.new_group":`مجموعة مدخل جديدة`,"admin.error.infer_failed":`تعذّر على Load Shedder استنتاج ذلك. حاول مرة أخرى.`,"admin.error.other_source_edited":`في {name} تعديلات غير محفوظة. احفظها أو تراجع عنها أولًا.`,"admin.settings.add_group":`+ إضافة مجموعة مدخل`,"admin.settings.shared.none":`لا يشارك مدخلاً`,"admin.settings.shared.join":`الانضمام إلى {name}`,"admin.settings.shared.form":`المشاركة مع {name}`,"admin.settings.group_must_go":`مغادرة المجموعة تترك فيها مصدراً واحداً، لذا تُحذف المجموعة أيضاً.`,"admin.settings.remove_group":`حذف المجموعة`,"admin.settings.position_sensor":`مستشعر يبيّن أي مصدر موصول`,"admin.setup.title":`إكمال الإعداد`,"admin.setup.count":`· تم {done} من {total}`,"admin.setup.step_sources":`إضافة مصادر الطاقة`,"admin.setup.step_problems":`معالجة المشاكل`,"admin.setup.step_tiers":`إنشاء مستويات الأولوية`,"admin.setup.step_loads":`إضافة الأحمال`,"admin.setup.step_monitor":`إيقاف وضع المراقبة فقط`,"admin.setup.about_sources":`من أين يحصل المنزل على الطاقة`,"admin.setup.about_tiers":`مجموعات تُفصل معًا`,"admin.setup.about_loads":`الأجهزة التي يتحكم بها Load Shedder`,"admin.setup.about_monitor":`السماح لـ Load Shedder بفصل الأجهزة`,"admin.setup.sources_count":`المصادر: {n}`,"admin.setup.fix":`إصلاح`,"admin.setup.fix_item":`إصلاح {name}`,"admin.setup.start":`ابدأ`,"admin.setup.turn_off":`إيقاف`,"admin.power.title":`القدرة الآن`,"admin.power.w":`{value} واط`,"admin.power.kw":`{value} ك.واط`,"admin.power.v":`{value} فولت`,"admin.power.unknown":`تعذّر معرفة المصدر الذي يغذّي المنزل`,"admin.power.of_a_breaker":`{used} أمبير من هدف القاطع البالغ {target} أمبير`,"admin.power.of_a_inverter":`{used} أمبير من حد العاكس البالغ {target} أمبير`,"admin.power.of_w_breaker":`{used} واط من هدف القاطع البالغ {target} واط`,"admin.power.of_w_inverter":`{used} واط من حد العاكس البالغ {target} واط`,"admin.shedding.title":`الفصل`,"admin.shedding.none":`لا شيء مفصول`,"admin.shedding.switched_off":`أجهزة مفصولة: {n}`,"admin.shedding.monitor_only":`المراقبة فقط`,"admin.status.monitor_only":`المراقبة فقط`,"admin.setup.start_step":`ابدأ: {step}`,"admin.setup.turn_off_monitor":`إيقاف وضع المراقبة فقط`,"admin.source.cant_tell":`لا يمكن معرفة ذلك: لا يوجد مستشعر يُظهره`,"admin.source.not_live":`غير متاح الآن`,"admin.source.live":`متاح الآن`,"admin.source.problem":`مشكلة`,"admin.battery.percent":`{soc} %`,"admin.generator.start":`تشغيل`,"admin.generator.stop":`إيقاف`,"admin.generator.start_named":`تشغيل {name}`,"admin.generator.stop_named":`إيقاف {name}`,"admin.action.clear_failed_start_named":`مسح فشل التشغيل: {name}`,"admin.action.clear_lockout_named":`مسح القفل: {name}`,"admin.load.back_in":`يعود خلال نحو {eta}`,"admin.load.why":`لماذا`,"admin.tiers.title":`مستويات الأولوية والأحمال`,"admin.tiers.create":`إنشاء مستوى أولوية`,"admin.details.title":`التفاصيل`,"admin.details.subtitle":`كيف قرّر Load Shedder`,"admin.details.supply_value":`{source}: {evidence}`,"admin.details.also_possible":`ممكن أيضًا`,"admin.details.none":`لا شيء`,"admin.details.room":`القدرة المتاحة في {name}`,"admin.details.room_left":`المتبقي {room}`,"admin.details.room_target":`المتبقي {room} قبل هدف {target}`,"admin.details.battery":`البطارية`,"admin.details.readings":`تحديث القراءات`,"admin.details.every_min":`كل {n} دقيقة تقريبًا`,"admin.details.every_s":`كل {n} ثانية تقريبًا`,"admin.details.limit":`الحد الفعّال: {value}`,"admin.supply.removed":`جهاز أو مصدر محذوف`,"admin.details.room_over":`تجاوز بمقدار {room}`,"admin.details.room_over_target":`تجاوز بمقدار {room} فوق الهدف {target}`,"admin.row.sensors.zero":`لا مستشعرات`,"admin.row.sensors.one":`مستشعر واحد`,"admin.row.sensors.two":`مستشعران`,"admin.row.sensors.few":`{count} مستشعرات`,"admin.row.sensors.many":`{count} مستشعرًا`,"admin.row.sensors.other":`{count} مستشعر`,"admin.row.devices.zero":`لا أجهزة`,"admin.row.devices.one":`جهاز واحد`,"admin.row.devices.two":`جهازان`,"admin.row.devices.few":`{count} أجهزة`,"admin.row.devices.many":`{count} جهازًا`,"admin.row.devices.other":`{count} جهاز`,"admin.row.band":`يُفصل تحت {shed} {unit} من البطارية، ويُعاد الوصل فوق {restore} {unit}`,"admin.row.runs_on":`يعمل على {names}`,"admin.row.no_sources":`لا مصادر بعد`,"admin.row.no_device":`لم يُختر جهاز بعد`},fr:{"common.not_set_up":`Load Shedder n'est pas configuré`,"common.site_missing":`Le site choisi est introuvable`,"common.several_sites":`Plusieurs sites trouvés. Le premier est affiché ; choisissez-en un dans les réglages de la carte.`,"common.showing_site":`Affichage : {name}.`,"common.error":`L'action a échoué : {message}`,"common.error_generic":`L'action a échoué`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Alimentation`,"supply.runtime":`il reste environ {hours}`,"supply.runtime_none":`il reste moins d'une minute`,"supply.monitor_only":`Observation seule : aucune charge n'est délestée`,"shedding.title":`Délestage`,"shedding.mode":`Mode de délestage`,"shedding.on":`Activé`,"shedding.off":`Désactivé`,"shedding.off_for":`Désactivé {duration}`,"shedding.tiers_off":`Paliers délestés : {n}`,"shedding.status_supply":`Sur {supply}`,"shedding.supply_unknown":`Alimentation indisponible`,"shedding.limit_pct":`{pct} % de la limite`,"shedding.limit_unknown":`Limite inconnue`,"shedding.meter_name":`Charge de l'alimentation`,"shedding.paused_until":`En pause jusqu'à {time}`,"shedding.paused_open":`En pause jusqu'à la réactivation`,"shedding.paused":`En pause`,"shedding.pause_unavailable":`La pause n'est pas disponible pour le moment`,"tiers.title":`Paliers`,"tiers.level":`Palier {level}`,"tiers.state.on":`Alimenté`,"tiers.state.switched_off":`Délesté`,"tiers.state.overload_only":`Seulement en cas de surcharge`,"tiers.state.unknown":`Inconnu`,"tiers.back":`Rétabli dans environ {eta}`,"tiers.order":`· délestés à partir du palier {level}`,"tiers.turned_off_by":`Désactivé par {name} à {time}`,"tiers.turned_off_at":`Désactivé à {time}`,"tiers.devices":`Charges de {name}`,"tiers.switch":`Délester si batterie faible : {name}`,"tiers.refuses":`Restent délestées si nécessaire : {names}`,"tiers.empty_heading":`Load Shedder n'est pas encore configuré`,"tiers.empty_text":`Demandez à la personne qui gère Home Assistant de le configurer.`,"tiers.empty_text_admin":`Ajoutez vos sources d'alimentation, paliers et charges dans le panneau d'administration.`,"tiers.open_admin":`Ouvrir le panneau d'administration`,"state.on":`Allumée`,"state.shed":`Délestée`,"state.restoring":`Rétablissement`,"state.override":`Forçage`,"state.locked_out":`Verrouillée`,"state.unmanaged":`Non gérée`,"state.undetermined":`Indéterminée`,"state.unavailable":`Indisponible`,"load.turn_on_now":`Allumer maintenant`,"load.turn_on_now_named":`Allumer maintenant · {duration}, {name}`,"load.requested":`Demandé…`,"load.state_kept_on":`Maintenue`,"load.state_kept_off":`Maintenue coupée`,"load.cancel":`Annuler`,"load.cancel_named":`Annuler : {name} repasse en automatique`,"load.kept_on_until":`Maintenue jusqu'à {time}`,"load.override_unavailable":`Forçage indisponible`,"override.automatic":`Automatique`,"override.keep_on":`Garder allumée {duration}`,"override.keep_off":`Garder éteinte`,"generator.start":`Démarrer le groupe électrogène`,"generator.stop":`Arrêter le groupe électrogène`,"generator.state.idle":`À l'arrêt`,"generator.state.start_requested":`Démarrage demandé`,"generator.state.starting":`Démarrage`,"generator.state.running":`En marche`,"generator.state.cooldown":`Refroidissement`,"generator.state.failed":`En échec`,"generator.state.unavailable":`Indisponible`,"banner.connection_lost":`Connexion perdue`,"banner.reload_needed":`L'intégration a été mise à jour. Rechargez cette page.`,"banner.reload":`Recharger`,"panel.site":`Site`,"panel.admin":`Administration`,"panel.title_site":`Load Shedder · {site}`,"panel.menu":`Menu`,"panel.connecting":`Connexion aux mises à jour en direct…`,"card.site":`Site`,"card.title":`Titre`,"card.show_generators":`Afficher les groupes électrogènes`,"card.show_pause":`Afficher la commande de pause`,"card.show_tiers":`Afficher les paliers`,"admin.site":`Site`,"admin.sites_empty":`Aucun site configuré`,"admin.not_admin":`Ce panneau est réservé aux administrateurs`,"admin.title":`Load Shedder`,"admin.nav.overview":`Vue d'ensemble`,"admin.nav.activity":`Activité`,"admin.nav.back":`Retour`,"admin.nav.set_up":`À configurer`,"admin.section.sources.intro":`D'où la maison tire son énergie, et les entrées que les sources partagent.`,"admin.section.tiers.intro":`Groupes d'appareils délestés ensemble, dans l'ordre.`,"admin.section.loads.intro":`Les appareils que Load Shedder déleste, par palier.`,"admin.section.options.intro":`Paramètres de l'ensemble du site.`,"admin.menu.more":`Plus d'actions`,"admin.menu.export":`Exporter les paramètres`,"admin.menu.release_all":`Rétablir tous les appareils délestés`,"admin.check.supply":`Alimentation`,"admin.check.tier":`Palier de priorité`,"admin.check.guard":`Protection contre la surcharge`,"admin.check.restore":`Rétablissement`,"admin.check.lockout":`Verrouillage`,"admin.check.override":`Forçage`,"admin.check.release":`Levée du délestage`,"admin.check.monitor_only":`Observation seule`,"admin.result.ok":`OK`,"admin.result.blocks":`Bloque`,"admin.result.info":`Remarque`,"admin.why.title":`Pourquoi maintenant`,"admin.why.eta":`Prévu {time}`,"admin.source.title":`Sources`,"admin.source.starting":`Démarrage`,"admin.action.release_all":`Rétablir tout`,"admin.action.cancel_release":`Annuler le rétablissement`,"admin.action.monitor_only_on":`Activer l'observation seule`,"admin.action.monitor_only_off":`Désactiver l'observation seule`,"admin.action.clear_lockout":`Lever le verrouillage`,"admin.action.clear_failed_start":`Effacer l'échec de démarrage`,"admin.action.confirm":`Confirmer`,"admin.action.cancel":`Annuler`,"admin.confirm.release_all":`Rétablir toutes les charges délestées ? Elles sont rétablies l'une après l'autre et l'alimentation peut être en surcharge.`,"admin.confirm.monitor_only_on":`Activer l'observation seule ? Rien n'est commuté tant que vous ne la désactivez pas.`,"admin.confirm.monitor_only_off":`Désactiver l'observation seule ? Les charges sont de nouveau commutées.`,"admin.banner.removed":`Ce site a été supprimé. Choisissez un autre site.`,"admin.banner.site_not_loaded":`Le site demandé n'est pas chargé. Le premier site est affiché à la place.`,"admin.banner.render_error":`Cette vue n'a pas pu être affichée. Utilisez plutôt les actions load_shedder.* des outils de développement.`,"admin.empty.sources":`Aucune source`,"admin.empty.tiers":`Aucun palier`,"admin.empty.checks":`Aucune vérification`,"admin.trace.filter.all":`Tout`,"admin.trace.filter.applied":`Terminé`,"admin.trace.filter.would":`Aurait été appliqué`,"admin.trace.filter.refused":`Refusé`,"admin.trace.filter.failed":`En échec`,"admin.export.title":`Exporter la configuration`,"admin.export.failed":`L'export a échoué : {message}`,"admin.supply.candidates":`Candidats : {names}`,"admin.supply.evidence":`Indices : {text}`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.over_target":`Au-dessus de la cible`,"admin.source.over_cap":`Au-dessus de la limite active`,"admin.tier.level":`Niveau {level}`,"admin.load.tier_missing":`Palier introuvable`,"admin.load.why_toggle":`Pourquoi maintenant : {name}`,"admin.trace.filter_target":`Appareil ou source`,"admin.trace.filter_outcome":`Résultat`,"admin.trace.target_removed":`Appareil ou source supprimé`,"admin.trace.show_forget":`Afficher les entrées internes`,"admin.trace.action.shed":`{target} délesté`,"admin.trace.action.restore":`{target} rétabli`,"admin.trace.action.gen_start":`{target} démarré`,"admin.trace.action.gen_stop":`{target} arrêté`,"admin.trace.action.forget":`{target} : état oublié`,"admin.trace.action.tier_off":`{target} : délestage désactivé`,"admin.trace.action.tier_on":`{target} : délestage réactivé`,"admin.trace.action.floor_reset":`{target} : seuil bas de la batterie réinitialisé`,"admin.section.activity.intro":`Ce que Load Shedder a fait, et pourquoi. Les plus récents d'abord.`,"admin.trace.day.today":`Aujourd'hui`,"admin.trace.day.yesterday":`Hier`,"admin.trace.empty.nothing.title":`Aucune activité pour l'instant`,"admin.trace.empty.nothing.text":`Les décisions s'affichent ici dès que Load Shedder agit ou agirait. L'observation seule enregistre ce qu'il aurait fait.`,"admin.trace.empty.none.title":`Rien ne correspond à ces filtres`,"admin.trace.empty.none.text":`Modifiez les filtres pour voir plus de ce que Load Shedder a fait.`,"admin.trace.show_all":`Tout afficher`,"admin.confirm.title":`Confirmation`,"admin.sites_loading":`Chargement des sites…`,"admin.field.default":`(par défaut)`,"admin.field.not_a_number":`Saisissez un nombre.`,"admin.field.not_a_time":`Saisissez une heure, par exemple 22:00.`,"admin.field.remove_value":`Retirer {value}`,"admin.field.add_value":`Ajouter`,"admin.field.none":`Non défini`,"admin.field.on":`Activé`,"admin.field.off":`Désactivé`,"admin.picker.search":`Rechercher par nom ou identifiant d'entité`,"admin.picker.no_match":`Aucune entité correspondante.`,"admin.picker.narrow":`Saisissez pour affiner la liste`,"admin.picker.used_by":`Utilisé par {name}`,"admin.picker.missing":`Introuvable`,"admin.picker.remove":`Retirer {name}`,"admin.live.unavailable":`Indisponible`,"admin.error.action_required":`Choisissez ce qu'il faut faire lors du délestage de cette charge.`,"admin.error.allowed_sources_required":`Choisissez au moins une source.`,"admin.error.band_hysteresis":`«\xA0Rétablir au-dessus de\xA0» doit être supérieur à «\xA0Délester sous\xA0».`,"admin.error.band_incomplete":`Saisissez les deux valeurs ou aucune.`,"admin.error.battery_exists":`Le site a déjà une batterie.`,"admin.error.battery_level_required":`Choisissez un capteur d'état de charge ou un capteur de tension.`,"admin.error.cap_required":`Saisissez un courant maximal ou une puissance maximale.`,"admin.error.entity_in_use":`Une autre charge gère déjà cette entité.`,"admin.error.evidence_required":`Choisissez au moins un capteur qui indique si l'alimentation est présente\xA0: capteur de puissance, de courant ou de tension, capteur marche/arrêt ou capteur de statut.`,"admin.error.hold_needs_switch":`Le mode «\xA0Maintien\xA0» nécessite une sortie de type interrupteur ou entrée logique. Choisissez-en une, ou passez en mode «\xA0Impulsion\xA0».`,"admin.error.house_load_entity_required":`Choisissez le capteur de consommation de la maison.`,"admin.error.invalid_duration":`Saisissez un nombre entier de minutes supérieur à 0.`,"admin.error.invalid_format":`Cette valeur n'est pas valide.`,"admin.error.invalid_position_map":`Associez chaque état à l'un des membres.`,"admin.error.invalid_state_map":`Utilisez uniquement connected, running, starting ou off comme valeurs, dans une liste de paires état\xA0: valeur.`,"admin.error.level_in_use":`Un autre palier a déjà ce niveau.`,"admin.error.member_in_other_group":`Une source ne peut être que dans un seul groupe.`,"admin.error.members_required":`Choisissez au moins deux sources.`,"admin.error.min_v_above_nominal":`La tension minimale ne doit pas dépasser la tension nominale.`,"admin.error.name_required":`Saisissez un nom.`,"admin.error.out_of_range":`En dehors de la plage autorisée.`,"admin.error.preferred_required":`Choisissez la source préférée parmi les membres.`,"admin.error.preset_needs_percent":`Les préréglages sont en pourcentage. Saisissez vous-même les tensions pour une batterie mesurée en volts.`,"admin.error.rated_required":`Saisissez la puissance nominale, supérieure à 0\xA0W.`,"admin.error.role_taken":`Ce capteur a le même rôle qu'un autre capteur choisi. Choisissez un seul capteur par rôle.`,"admin.error.sensor_unusable":`Ce capteur ne peut pas être utilisé ici. Choisissez un capteur de puissance, de courant ou de tension, un capteur marche/arrêt ou un capteur de statut.`,"admin.error.threshold_required":`Un capteur de tension nécessite un seuil.`,"admin.error.tier_missing":`Ce palier n'existe plus.`,"admin.error.tolerant_incomplete":`Une limite tolérante nécessite la surcharge admise et la durée pendant laquelle elle est admise.`,"admin.error.value_required":`Choisissez une valeur.`,"admin.error.unknown":`Problème : {code}`,"admin.settings.advanced":`Avancé`,"admin.settings.topic.options.general":`Général`,"admin.settings.topic.options.house_load":`Consommation de la maison`,"admin.settings.topic.options.advanced":`Délais`,"admin.settings.topic.tier.tier":`Palier de priorité`,"admin.settings.topic.tier.advanced":`Plage batterie et règles`,"admin.settings.topic.load.target":`Cible`,"admin.settings.topic.load.action":`Action de délestage`,"admin.settings.topic.load.power":`Puissance`,"admin.settings.topic.load.advanced":`Réglages`,"admin.field.options.margin_w":`Marge de sécurité`,"admin.field.options.nominal_v":`Tension nominale`,"admin.field.options.battery_floor_pct":`Seuil bas de la batterie`,"admin.field.options.notify_targets":`Destinataires des notifications`,"admin.field.options.override_durations_min":`Durées de forçage`,"admin.field.options.pause_durations_min":`Durées de pause`,"admin.field.options.house_load.mode":`Source`,"admin.field.options.house_load.entity_id":`Capteur de consommation de la maison`,"admin.field.options.restore_gap_s":`Délai entre rétablissements`,"admin.field.options.settle_s":`Temps de stabilisation`,"admin.field.options.slow_sensor_warn_s":`Alerte capteur lent`,"admin.field.options.notify_rate_limit_s":`Limite de fréquence des notifications`,"admin.field.tier.name":`Nom`,"admin.field.tier.level":`Niveau`,"admin.field.tier.allowed_sources":`Sources autorisées`,"admin.field.tier.preset":`Préréglage`,"admin.field.tier.shed_below":`Délester sous`,"admin.field.tier.restore_above":`Rétablir au-dessus de`,"admin.field.tier.band_applies_on":`Appliquer la plage sur`,"admin.field.tier.permission_entity":`Autorisation`,"admin.field.tier.surplus_min_w":`Surplus minimal`,"admin.field.tier.stale_policy":`Quand les mesures sont périmées`,"admin.field.load.name":`Nom`,"admin.field.load.entity_id":`Entité cible`,"admin.field.load.tier_id":`Palier`,"admin.field.load.order":`Ordre`,"admin.field.load.action":`Action`,"admin.field.load.power_entity":`Capteur de puissance`,"admin.field.load.current_entity":`Capteur de courant`,"admin.field.load.rated_w":`Puissance nominale`,"admin.field.load.surge_factor":`Facteur d'appel`,"admin.field.load.min_on_s":`Durée minimale d'allumage`,"admin.field.load.min_off_s":`Durée minimale d'arrêt`,"admin.field.load.related_entities":`Entités associées`,"admin.field.load.override_allowed":`Autoriser le forçage manuel`,"admin.field.choice.house_load_mode.none":`Non utilisée`,"admin.field.choice.house_load_mode.measured":`Mesurée par un capteur`,"admin.field.choice.house_load_mode.derived":`Déduite de l'alimentation`,"admin.field.choice.house_load_mode.sum_of_loads":`Somme des charges gérées`,"admin.field.choice.stale_policy.hold":`Laisser les charges en l'état`,"admin.field.choice.stale_policy.shed":`Délester les charges`,"admin.field.choice.tier_preset.none":`Aucun préréglage`,"admin.field.choice.tier_preset.conservative":`Prudent (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Équilibré (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Agressif (45 / 60)`,"admin.field.choice.tier_preset.custom":`Personnalisé`,"admin.field.choice.shed_action.turn_off":`Éteindre`,"admin.field.choice.shed_action.set_hvac_mode":`Régler le mode CVC`,"admin.field.choice.shed_action.set_preset":`Régler le préréglage`,"admin.field.choice.shed_action.set_temperature":`Régler la température`,"admin.field.choice.shed_action.set_operation_mode":`Régler le mode de fonctionnement`,"admin.field.choice.shed_action.set_water_temperature":`Régler la température de l'eau`,"admin.field.choice.shed_action.set_number":`Régler le nombre`,"admin.field.choice.shed_action.set_option":`Sélectionner une option`,"admin.settings.allow_battery_hint":`La plage ne compte que si ce palier peut fonctionner sur batterie, et la batterie n'est pas encore autorisée.`,"admin.settings.allow_battery":`Autoriser la batterie`,"admin.settings.action_value":`Valeur`,"admin.settings.section.options":`Paramètres du site`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Groupes d'entrée`,"admin.settings.section.tiers":`Paliers`,"admin.settings.section.loads":`Charges`,"admin.settings.add_tier":`+ Ajouter un palier`,"admin.settings.add_load":`+ Ajouter une charge`,"admin.settings.changed":`modifié`,"admin.settings.problem":`{count} problème`,"admin.settings.problems":`{count} problèmes`,"admin.settings.will_be_removed":`sera supprimé`,"admin.settings.undo":`Annuler la suppression`,"admin.settings.remove":`Supprimer`,"admin.settings.revert":`Annuler les modifications de cet élément`,"admin.settings.open_in_ha":`Ouvrir dans Home Assistant`,"admin.settings.move_up":`Monter {name}`,"admin.settings.move_down":`Descendre {name}`,"admin.settings.drag":`Glisser pour réordonner`,"admin.settings.moved":`{name} déplacé à la position {position}`,"admin.settings.remove_tier_title":`Supprimer le palier {name} ? Il contient encore des charges.`,"admin.settings.move_loads_to":`Déplacer ses charges vers`,"admin.settings.remove_loads_too":`Les supprimer aussi`,"admin.settings.action_reset":`La cible a changé, l'action de délestage a donc été réinitialisée.`,"admin.settings.remove_source_title":`Supprimer la source {name} ? Elle est encore utilisée.`,"admin.settings.take_out_of_them":`La supprimer et la retirer de ceux-ci`,"admin.settings.used_by_tiers":`Autorisée dans les paliers : {names}`,"admin.settings.used_by_groups":`Membre des groupes d'entrée : {names}`,"admin.settings.remove_group_too":`Supprimer aussi le groupe d'entrée {name}, qui n'aurait plus qu'une source`,"admin.settings.row_menu":`Autres actions`,"admin.settings.new_tier":`Nouveau palier`,"admin.settings.new_load":`Nouvelle charge`,"admin.settings.sensors":`Capteurs : {count}`,"admin.settings.state_map.state":`État {state}`,"admin.settings.state_map.unmapped":`Non associé`,"admin.settings.work_out_roles":`Déterminer les rôles`,"admin.settings.reverse_direction":`Inverser le sens`,"admin.settings.roles_stale":`Capteurs modifiés — déterminez à nouveau les rôles`,"admin.settings.role.flow":`flux de puissance`,"admin.settings.role.line_live":`présence de tension sur la ligne (marche/arrêt)`,"admin.settings.role.status":`statut`,"admin.settings.role.hint":`indice`,"admin.settings.role.line_voltage":`tension de ligne (indique que la ligne est sous tension)`,"admin.settings.role.voltage":`tension (conversion entre watts et ampères)`,"admin.settings.role.current":`courant`,"admin.settings.role.soc":`état de charge`,"admin.settings.role.battery_voltage":`tension de la batterie`,"admin.settings.role.battery_power":`puissance de la batterie`,"admin.settings.role.capacity":`capacité`,"admin.settings.role.solar":`puissance solaire`,"admin.settings.note.battery_voltage_dropped":`Le capteur de tension de la batterie est ignoré car un capteur d'état de charge a été choisi.`,"admin.settings.note.cannot_tell_apart":`Load Shedder ne peut pas distinguer les deux sources sans capteur propre à chacune ; tant que l'entrée est sous tension, il applique la limite la plus basse.`,"admin.settings.note.slow_sensor":`Ce capteur se met à jour lentement, une limite stricte peut donc réagir trop tard. Si l'onduleur impose lui-même la limite, réglez-le sous Limite du disjoncteur ; sinon choisissez un capteur de flux plus rapide.`,"admin.settings.members":`Membres : {count}`,"admin.settings.suggest_failed":`Impossible de rechercher cette cible. Choisissez-la à nouveau quand l'entité existera.`,"admin.settings.changes_region":`Modifications non enregistrées`,"admin.settings.count":`{count} modifications`,"admin.settings.count_one":`1 modification`,"admin.settings.problem_count":`{count} problèmes`,"admin.settings.problem_count_one":`1 problème`,"admin.settings.show":`Afficher`,"admin.settings.discard":`Abandonner`,"admin.settings.save":`Enregistrer`,"admin.settings.saving":`Enregistrement…`,"admin.settings.conflict":`Ce site a été modifié ailleurs : vos modifications ne peuvent pas être enregistrées par-dessus. Concerné :`,"admin.settings.reload":`Recharger`,"admin.settings.keep_editing":`Garder mes modifications pour l'instant`,"admin.settings.discard_confirm":`Abandonner toutes vos modifications non enregistrées ?`,"admin.settings.leave_confirm":`Vos modifications non enregistrées restent dans cet onglet du navigateur. Quitter cette page ?`,"admin.settings.remove_warning":`La suppression efface les appareils, les entités et l'historique de ces éléments :`,"admin.settings.earlier_problems":`Ce site a des problèmes enregistrés auparavant. Corrigez-les pour enregistrer.`,"admin.settings.restore":`Vous avez des modifications non enregistrées dans cet onglet du navigateur.`,"admin.settings.restore_action":`Restaurer`,"admin.settings.restore_stale":`Vos anciennes modifications non enregistrées ne correspondent plus à ce site et ont été abandonnées.`,"admin.settings.save_failed":`L'enregistrement a échoué ; rien n'a été modifié`,"admin.settings.not_back":`Le site n'est pas revenu après l'enregistrement (état : {state}). Vérifiez-le dans Home Assistant.`,"admin.settings.not_loaded":`Ce site n'est pas chargé pour le moment. Vos modifications sont conservées.`,"admin.settings.load_failed":`Le site n'a pas pu être lu. Nouvelle tentative…`,"admin.settings.reloading":`Enregistré. Rechargement du site…`,"admin.settings.loading":`Chargement du site…`,"admin.settings.entry_state.loaded":`Chargé`,"admin.settings.entry_state.setup_in_progress":`Configuration en cours`,"admin.settings.entry_state.setup_error":`Échec de la configuration`,"admin.settings.entry_state.setup_retry":`Nouvelle tentative en attente`,"admin.settings.entry_state.not_loaded":`Non chargé`,"admin.settings.entry_state.failed_unload":`Échec du déchargement`,"admin.settings.entry_state.migration_error":`Échec de la migration`,"admin.settings.entry_state.unload_in_progress":`Déchargement en cours`,"admin.settings.topic.source.sensors":`Nom et capteurs`,"admin.settings.topic.source.shared":`Entrée partagée`,"admin.settings.topic.source.limit":`Limite du disjoncteur`,"admin.settings.topic.source.generator":`Contrôle du groupe électrogène`,"admin.settings.topic.source.advanced":`Avancé`,"admin.settings.topic.input_group.members":`Nom et sources`,"admin.settings.topic.input_group.input":`Capteur d'entrée`,"admin.settings.topic.input_group.mode":`Mode`,"admin.settings.topic.input_group.position":`Position de l'inverseur`,"admin.field.source.name":`Nom`,"admin.field.source.sensors":`Capteurs`,"admin.field.source.group":`Partage une entrée d'onduleur avec`,"admin.field.source.cap.max_current_a":`Courant maximal`,"admin.field.source.cap.max_power_w":`Puissance maximale`,"admin.field.source.cap.target_pct":`Cible`,"admin.field.source.cap.profile":`Profil`,"admin.field.source.cap.tolerant_over_pct":`Surcharge admise`,"admin.field.source.cap.tolerant_duration_s":`Admise pendant`,"admin.field.source.cap.inverter_enforced":`L'onduleur impose la limite`,"admin.field.source.cap.inverter_limit_entity":`Entité de limite de l'onduleur`,"admin.field.source.generator.output_entity":`Sortie de démarrage`,"admin.field.source.generator.output_mode":`Mode de la sortie`,"admin.field.source.generator.starting":`Capteur de démarrage`,"admin.field.source.generator.starting.state_map":`États du capteur de démarrage`,"admin.field.source.generator.warmup_s":`Montée en température`,"admin.field.source.generator.start_soc_below":`Démarrer quand la batterie est sous`,"admin.field.source.generator.start_load_above_w":`Démarrer quand la consommation dépasse`,"admin.field.source.generator.start_permission_entity":`Autorisation de démarrage`,"admin.field.source.generator.stop_soc_above":`Arrêter quand la batterie est au-dessus de`,"admin.field.source.generator.stop_load_below_w":`Arrêter quand la consommation est sous`,"admin.field.source.generator.stop_when_source_available":`Arrêter au retour de cette source`,"admin.field.source.generator.quiet_start":`Heures calmes de`,"admin.field.source.generator.quiet_end":`Heures calmes jusqu'à`,"admin.field.source.generator.quiet_start_soc_below":`Heures calmes : démarrer quand la batterie est sous`,"admin.field.source.generator.quiet_start_load_above_w":`Heures calmes : démarrer quand la consommation dépasse`,"admin.field.source.generator.min_run_s":`Durée de marche minimale`,"admin.field.source.generator.max_run_s":`Durée de marche maximale`,"admin.field.source.generator.cooldown_s":`Refroidissement`,"admin.field.source.generator.rest_s":`Repos`,"admin.field.source.generator.fail_start_s":`Échec de démarrage après`,"admin.field.source.generator.fail_stop_s":`Échec d'arrêt après`,"admin.field.source.generator.household_may_start":`Les habitants peuvent le démarrer`,"admin.field.source.flow.threshold":`Seuil du flux de puissance`,"admin.field.source.flow.sign":`Sens du flux de puissance`,"admin.field.source.flow.max_age_s":`Âge maximal du flux de puissance`,"admin.field.source.evidence:line_live.threshold":`Seuil de présence de la ligne`,"admin.field.source.evidence:line_live.on_states":`États de présence de la ligne`,"admin.field.source.evidence:line_live.max_age_s":`Âge maximal de la présence de la ligne`,"admin.field.source.evidence:hint.entity_id":`Capteur indice`,"admin.field.source.evidence:status.state_map":`États du capteur de statut`,"admin.field.source.evidence:hint.state_map":`États du capteur indice`,"admin.field.source.voltage.nominal_v":`Tension nominale`,"admin.field.source.voltage.min_v":`Tension minimale`,"admin.field.source.voltage.pf_estimate":`Facteur de puissance`,"admin.field.source.battery.power_sign":`Sens de la puissance`,"admin.field.source.battery.capacity_kwh":`Capacité`,"admin.field.source.battery.inverter_limit_w":`Limite de l'onduleur`,"admin.field.source.battery.inverter_output_entity":`Sortie de l'onduleur`,"admin.field.input_group.name":`Nom`,"admin.field.input_group.members":`Sources`,"admin.field.input_group.input_present.entity_id":`Capteur d'entrée`,"admin.field.input_group.input_present.threshold":`Seuil`,"admin.field.input_group.input_present.on_states":`États « actif »`,"admin.field.input_group.input_present.max_age_s":`Âge maximal`,"admin.field.input_group.mode":`Mode`,"admin.field.input_group.preferred":`Source préférée`,"admin.field.input_group.position.entity_id":`Capteur de position`,"admin.field.choice.cap_profile.strict":`Strict`,"admin.field.choice.cap_profile.tolerant":`Tolérant`,"admin.field.choice.output_mode.hold":`Maintien`,"admin.field.choice.output_mode.pulse":`Impulsion`,"admin.field.choice.sign.normal":`Normal`,"admin.field.choice.sign.reversed":`Inversé`,"admin.field.choice.group_mode.manual":`Manuel`,"admin.field.choice.group_mode.ats":`Inverseur de source automatique`,"admin.field.choice.status_value.connected":`Connecté`,"admin.field.choice.status_value.running":`En marche`,"admin.field.choice.status_value.starting":`Démarrage`,"admin.field.choice.status_value.off":`Arrêté`,"admin.settings.add_source":`+ Ajouter une source d'énergie`,"admin.settings.source_kind":`Quel type de source d'énergie ?`,"admin.field.choice.source_kind.grid":`Réseau`,"admin.field.choice.source_kind.generator":`Groupe électrogène`,"admin.field.choice.source_kind.battery":`Batterie`,"admin.field.choice.source_kind.solar":`Solaire`,"admin.settings.breaker_size":`Calibre du disjoncteur`,"admin.settings.shares_input_with":`Partage une entrée de l'onduleur avec`,"admin.settings.shares_none":`Ne partage pas`,"admin.settings.can_start":`Load Shedder peut le démarrer`,"admin.settings.output_entity":`Sortie de démarrage`,"admin.settings.may_start":`Les habitants peuvent le démarrer`,"admin.settings.input_sensor":`Capteur qui indique que l'entrée partagée est sous tension`,"admin.settings.position_map":`Quelle source est connectée dans chaque état`,"admin.settings.use_map":`Utiliser cette correspondance`,"admin.settings.working":`Détermination des rôles…`,"admin.settings.add_to_changes":`Ajouter aux modifications`,"admin.settings.new_source":`Nouvelle source d'énergie`,"admin.settings.new_group":`Nouveau groupe d'entrée`,"admin.error.infer_failed":`Load Shedder n'a pas pu le déterminer. Réessayez.`,"admin.error.other_source_edited":`{name} a des modifications non enregistrées : enregistrez-les ou annulez-les d'abord.`,"admin.settings.add_group":`+ Ajouter un groupe d'entrée`,"admin.settings.shared.none":`Ne partage pas d'entrée`,"admin.settings.shared.join":`Rejoindre {name}`,"admin.settings.shared.form":`Partager avec {name}`,"admin.settings.group_must_go":`Quitter le groupe n'y laisse qu'une source : le groupe doit donc être supprimé aussi.`,"admin.settings.remove_group":`Supprimer le groupe`,"admin.settings.position_sensor":`Capteur qui indique quelle source est connectée`,"admin.setup.title":`Terminer la configuration`,"admin.setup.count":`· {done} sur {total} terminées`,"admin.setup.step_sources":`Ajouter des sources d'énergie`,"admin.setup.step_problems":`Corriger les problèmes`,"admin.setup.step_tiers":`Créer des paliers`,"admin.setup.step_loads":`Ajouter des charges`,"admin.setup.step_monitor":`Désactiver l'observation seule`,"admin.setup.about_sources":`d'où la maison tire son énergie`,"admin.setup.about_tiers":`groupes qui sont délestés ensemble`,"admin.setup.about_loads":`les appareils que Load Shedder commute`,"admin.setup.about_monitor":`laisser Load Shedder commuter les appareils`,"admin.setup.sources_count":`Sources : {n}`,"admin.setup.fix":`Corriger`,"admin.setup.fix_item":`Corriger {name}`,"admin.setup.start":`Commencer`,"admin.setup.turn_off":`Désactiver`,"admin.power.title":`Puissance actuelle`,"admin.power.w":`{value} W`,"admin.power.kw":`{value} kW`,"admin.power.v":`{value} V`,"admin.power.unknown":`Impossible de savoir quelle source alimente la maison`,"admin.power.of_a_breaker":`{used} A sur {target} A (cible du disjoncteur)`,"admin.power.of_a_inverter":`{used} A sur {target} A (limite de l'onduleur)`,"admin.power.of_w_breaker":`{used} W sur {target} W (cible du disjoncteur)`,"admin.power.of_w_inverter":`{used} W sur {target} W (limite de l'onduleur)`,"admin.shedding.title":`Délestage`,"admin.shedding.none":`Rien n'est délesté`,"admin.shedding.switched_off":`Appareils délestés : {n}`,"admin.shedding.monitor_only":`Observation seule`,"admin.status.monitor_only":`observation seule`,"admin.setup.start_step":`Commencer : {step}`,"admin.setup.turn_off_monitor":`Désactiver l'observation seule`,"admin.source.cant_tell":`Impossible de le savoir : aucun capteur ne l'indique`,"admin.source.not_live":`Inactive`,"admin.source.live":`Active`,"admin.source.problem":`Problème`,"admin.battery.percent":`{soc} %`,"admin.generator.start":`Démarrer`,"admin.generator.stop":`Arrêter`,"admin.generator.start_named":`Démarrer {name}`,"admin.generator.stop_named":`Arrêter {name}`,"admin.action.clear_failed_start_named":`Effacer l'échec de démarrage : {name}`,"admin.action.clear_lockout_named":`Lever le verrouillage : {name}`,"admin.load.back_in":`de retour dans environ {eta}`,"admin.load.why":`Pourquoi`,"admin.tiers.title":`Paliers et charges`,"admin.tiers.create":`Créer un palier`,"admin.details.title":`Détails`,"admin.details.subtitle":`Comment Load Shedder a décidé`,"admin.details.supply_value":`{source} : {evidence}`,"admin.details.also_possible":`Aussi possible`,"admin.details.none":`Aucune`,"admin.details.room":`Puissance disponible de {name}`,"admin.details.room_left":`{room} restants`,"admin.details.room_target":`{room} restants avant la cible de {target}`,"admin.details.battery":`Batterie`,"admin.details.readings":`Mise à jour des mesures`,"admin.details.every_min":`environ toutes les {n} min`,"admin.details.every_s":`environ toutes les {n} s`,"admin.details.limit":`Limite active : {value}`,"admin.supply.removed":`Appareil ou source supprimé`,"admin.details.room_over":`dépassement de {room}`,"admin.details.room_over_target":`dépassement de {room} au-delà de la cible de {target}`,"admin.row.sensors.one":`{count} capteur`,"admin.row.sensors.other":`{count} capteurs`,"admin.row.devices.one":`{count} appareil`,"admin.row.devices.other":`{count} appareils`,"admin.row.band":`Coupé sous {shed} {unit} de batterie, rétabli au-dessus de {restore} {unit}`,"admin.row.runs_on":`alimenté par {names}`,"admin.row.no_sources":`Aucune source pour l'instant`,"admin.row.no_device":`Aucun appareil choisi pour l'instant`}},cr=new Set([`ar`]);function lr(e,t){let n=e.toLowerCase().split(/[-_]/)[0]??``,r=n===`ar`||n===`fr`?n:`en`,i=t[r]??{},a=t.en??{},o=new Intl.PluralRules(r),s=r===`en`?o:new Intl.PluralRules(`en`),c=(e,t)=>{if(`${e}.other`in i||`${e}.other`in a)return i[`${e}.${o.select(t)}`]??i[`${e}.other`]??a[`${e}.${s.select(t)}`]??a[`${e}.other`]};return{t:(e,t)=>{let n=t?.count,r=(typeof n==`number`?c(e,n):void 0)??i[e]??a[e]??e;return t===void 0?r:r.replace(/\{(\w+)\}/g,(e,n)=>n in t?String(t[n]):e)},dir:cr.has(r)?`rtl`:`ltr`,lang:r}}function ur(e){return lr(e,sr)}function dr(e){return e instanceof Error?e.message:typeof e==`string`?e:typeof e==`object`&&e&&`message`in e&&typeof e.message==`string`?e.message:``}function fr(e){return e.callWS({type:`load_shedder/version`})}var E=[T,o`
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
  `];C(`ls-admin-confirm`,class extends b{static{this.properties={open:{type:Boolean},title:{type:String},body:{type:String},confirmLabel:{type:String},cancelLabel:{type:String}}}static{this.styles=[...E,o`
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
    `]}constructor(){super(),this.open=!1,this.title=``,this.body=``,this.confirmLabel=``,this.cancelLabel=``}updated(e){this.open&&e.has(`open`)&&this.renderRoot.querySelector(`[role=alertdialog]`)?.focus()}keydown(e){e.key===`Escape`&&(e.stopPropagation(),S(this,`ls-cancel`,void 0))}render(){return this.open?_`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-confirm-title"
      aria-describedby="ls-confirm-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${w(`mdi:alert-circle-outline`)}<strong id="ls-confirm-title" class="ls-grow">${this.title}</strong>
      </div>
      <div id="ls-confirm-body" class="ls-text">${this.body}</div>
      <div class="ls-row">
        <button type="button" class="ls-primary" @click=${()=>S(this,`ls-confirm`,void 0)}>
          ${this.confirmLabel}
        </button>
        <button type="button" @click=${()=>S(this,`ls-cancel`,void 0)}>${this.cancelLabel}</button>
      </div>
    </div>`:y}}),C(`ls-card`,class extends b{static{this.properties={heading:{type:String},headingNote:{type:String},level:{type:Number},_hasActions:{state:!0}}}static{this.styles=o`
    ${T}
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
  `}constructor(){super(),this._onActionsChange=e=>{this._hasActions=e.target.assignedNodes({flatten:!0}).length>0},this.level=2,this._hasActions=!1}firstUpdated(){this._hasActions=this.querySelector(`:scope > [slot="actions"]`)!==null}render(){let e=this.heading??``,t=this.headingNote??``,n=t===``?e:_`${e} <span class="note">${t}</span>`;return _`<div class="card">
      ${e===``?y:this.level===3?_`<h3>${n}</h3>`:_`<h2>${n}</h2>`}
      <slot></slot>
      <slot name="actions" class=${this._hasActions?`actions`:``} @slotchange=${this._onActionsChange}></slot>
    </div>`}});function D(e,t,n=0){let r={maximumFractionDigits:n,useGrouping:!1,numberingSystem:`latn`};try{return new Intl.NumberFormat(t,r).format(e)}catch{return new Intl.NumberFormat(`en`,r).format(e)}}function pr(e,t,n){return Math.abs(e)<1e3?n(`admin.power.w`,{value:D(e,t)}):n(`admin.power.kw`,{value:D(e/1e3,t,1)})}function mr(e){let t=e.active_headroom?.source_id;return(t===void 0?void 0:e.sources.find(e=>e.id===t))??e.sources.find(t=>t.id===e.supply.state)}function hr(e){return e.supply.state===`undetermined`||e.supply.state===`ambiguous`}function gr(e){return hr(e)?``:e.supply.source===``?mr(e)?.name??``:e.supply.source}function _r(e,t){return e.supply.candidates.map(n=>e.sources.find(e=>e.id===n)?.name??t(`admin.supply.removed`)).join(`, `)}function ei(e,t,n,r=!0){let i=mr(e),a=[];return i?.flow_w!==null&&i?.flow_w!==void 0&&a.push(pr(i.flow_w,t,n)),r&&i?.voltage_v!==null&&i?.voltage_v!==void 0&&a.push(n(`admin.power.v`,{value:D(i.voltage_v,t)})),a.join(` · `)}function ti(e,t,n){let r=e.active_headroom;if(r==null)return;let i=r.target_a!==null&&r.room_a!==null&&r.target_a>0,a=r.target_w!==null&&r.room_w!==null&&r.target_w>0,o=r.binding===`w`?a?`w`:i?`a`:void 0:i?`a`:a?`w`:void 0;if(o===void 0)return;let s=o===`a`?r.target_a:r.target_w,c=o===`a`?r.room_a:r.room_w,l=Math.max(0,s-c),u=+(o===`a`),d=r.limit_kind===`inverter`?`inverter`:`breaker`;return{pct:l/s*100,label:n(`admin.power.of_${o}_${d}`,{used:D(l,t,u),target:D(s,t,u)})}}function ni(e,t){if(!Number.isFinite(e))return``;let n=Math.round(e*60);return n>=1?t(`supply.runtime`,{hours:n>=60?t(`duration.hour`,{n:Math.round(e)}):t(`duration.min`,{n})}):t(`supply.runtime_none`)}function ri(e,t,n){if(e==null)return``;let r=[];return e.soc!==null&&r.push(n(`admin.battery.percent`,{soc:D(e.soc,t)})),e.runtime_h!==null&&r.push(ni(e.runtime_h,n)),r.filter(e=>e!==``).join(` · `)}C(`ls-admin-details-card`,class extends b{static{this.properties={overview:{attribute:!1},t:{attribute:!1},lang:{type:String},_open:{state:!0}}}static{this.styles=[T,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      button.toggle {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: 48px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        border-radius: var(--ls-radius);
      }
      button.toggle:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .title {
        flex: 1 1 auto;
        font-size: var(--ls-font-heading);
        font-weight: 600;
      }
      .sec {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: var(--ls-space-1) var(--ls-space-3);
        padding-block: var(--ls-space-2);
        border-block-start: 1px solid var(--ls-divider);
      }
      .row .label {
        flex: 1 1 12ch;
      }
      .row .value {
        flex: 2 1 16ch;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
        text-align: end;
      }
    `]}constructor(){super(),this.t=e=>e,this.lang=`en`,this._open=!1}rows(e){let{t,lang:n}=this,r=[],i=gr(e);r.push({label:t(`supply.title`),value:e.supply.evidence===``?i===``?t(`admin.power.unknown`):i:t(`admin.details.supply_value`,{source:i===``?t(`admin.power.unknown`):i,evidence:e.supply.evidence})}),r.push({label:t(`admin.details.also_possible`),value:e.supply.candidates.length===0?t(`admin.details.none`):_r(e,t)});let a=this.room(e);a!==void 0&&r.push(a);for(let[i,a]of[[`over_target`,`admin.source.over_target`],[`over_cap`,`admin.source.over_cap`]]){let o=e.sources.filter(e=>e.headroom?.[i]===!0).map(e=>e.name);if(o.length===0)continue;let s=i===`over_cap`?e.active_headroom?.cap_w:null,c=o.join(`, `);r.push({label:t(a),value:s==null?c:`${c} · ${t(`admin.details.limit`,{value:pr(s,n,t)})}`})}let o=ri(e.battery,n,t);o!==``&&r.push({label:t(`admin.details.battery`),value:o});let s=Math.max(0,...e.sources.map(e=>e.update_interval_s??0));return s>0&&r.push({label:t(`admin.details.readings`),value:s<90?t(`admin.details.every_s`,{n:D(Math.max(1,Math.round(s)),n)}):t(`admin.details.every_min`,{n:D(Math.round(s/60),n)})}),r}room(e){let t=e.active_headroom,n=mr(e);if(t==null||n===void 0)return;let{t:r,lang:i}=this,a=[];if(t.room_a!==null&&a.push(r(`admin.source.amps`,{value:D(Math.abs(t.room_a),i,1)})),t.room_w!==null&&a.push(r(`admin.source.watts`,{value:D(Math.abs(t.room_w),i)})),a.length===0)return;let o=(t.room_a??0)<0||(t.room_w??0)<0,s=t.binding===`w`||t.target_a===null?t.target_w===null?``:r(`admin.source.watts`,{value:D(t.target_w,i)}):r(`admin.source.amps`,{value:D(t.target_a,i,1)}),c=a.join(` · `);return{label:r(`admin.details.room`,{name:n.name}),value:o?r(s===``?`admin.details.room_over`:`admin.details.room_over_target`,{room:c,target:s}):s===``?r(`admin.details.room_left`,{room:c}):r(`admin.details.room_target`,{room:c,target:s})}}render(){let e=this.overview;if(e===void 0)return y;let t=this.t;return _`<ls-card>
      <button
        type="button"
        class="toggle"
        aria-expanded=${this._open?`true`:`false`}
        aria-controls="details"
        @click=${()=>{this._open=!this._open}}
      >
        <span class="title">${t(`admin.details.title`)}</span>
        <span class="sec">${t(`admin.details.subtitle`)}</span>
        ${w(this._open?`mdi:chevron-up`:`mdi:chevron-down`)}
      </button>
      <div id="details">
        ${this._open?this.rows(e).map(e=>_`<div class="row">
                    <span class="label">${e.label}</span><span class="value">${e.value}</span>
                  </div>`):y}
      </div>
    </ls-card>`}}),C(`ls-meter`,class extends b{static{this.properties={value:{attribute:!1},label:{type:String},name:{type:String},warnAt:{type:Number},errorAt:{type:Number}}}static{this.styles=o`
    ${T}
    :host {
      display: block;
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
  `}constructor(){super(),this.value=null,this.label=``,this.name=``,this.warnAt=90,this.errorAt=100}render(){if(this.value===null)return _`<div class="label">${this.label}</div>`;let e=Math.min(100,Math.max(0,this.value));return _`<div
        class="bar ${this.value>=this.errorAt?`error`:this.value>=this.warnAt?`warning`:`ok`}"
        role="meter"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label=${this.name===``?y:this.name}
        aria-valuenow=${e}
        aria-valuetext=${this.label}
      >
        <div class="fill" style="inline-size: ${e}%"></div>
      </div>
      ${this.label===``?y:_`<div class="label">${this.label}</div>`}`}}),C(`ls-admin-power-card`,class extends b{static{this.properties={overview:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[T,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      ls-card {
        block-size: 100%;
      }
      .big {
        font-size: 22px;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .sec {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
      ls-meter {
        margin-block-start: var(--ls-space-2);
      }
    `]}constructor(){super(),this.t=e=>e,this.lang=`en`}render(){let e=this.overview;if(e===void 0)return y;let{t,lang:n}=this,r=gr(e),i=t(`admin.power.title`);if(hr(e)||r===``)return _`<ls-card .heading=${i}>
        <div class="big">${t(`admin.power.unknown`)}</div>
        ${e.supply.evidence===``?y:_`<div class="sec">${t(`admin.supply.evidence`,{text:e.supply.evidence})}</div>`}
        ${e.supply.candidates.length===0?y:_`<div class="sec">${t(`admin.supply.candidates`,{names:_r(e,t)})}</div>`}
      </ls-card>`;let a=ei(e,n,t),o=ti(e,n,t);return _`<ls-card .heading=${i}>
      <div class="big">${r}</div>
      ${a===``?y:_`<div class="sec">${a}</div>`}
      ${o===void 0?y:_`<ls-meter
              .value=${o.pct}
              .warnAt=${80}
              .errorAt=${100.0001}
              .label=${o.label}
              .name=${t(`shedding.meter_name`)}
            ></ls-meter>`}
    </ls-card>`}});var ii={sources:`sources`,tiers:`tiers`,loads:`loads`};C(`ls-admin-setup-card`,class extends b{static{this.properties={setup:{attribute:!1},t:{attribute:!1}}}static{this.styles=[T,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      :host([hidden]) {
        display: none;
      }
      .row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        min-inline-size: 0;
        padding-block: var(--ls-space-2);
        border-block-start: 1px solid var(--ls-divider);
      }
      .row:first-of-type {
        border-block-start: 0;
      }
      .grow {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .sec {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .ico {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 28px;
        block-size: 28px;
        border-radius: 50%;
        font-size: var(--ls-font-small);
        --mdc-icon-size: 18px;
      }
      .done .ico {
        background: color-mix(in srgb, var(--ls-success) 16%, transparent);
        color: var(--ls-success);
      }
      .problem .ico {
        background: color-mix(in srgb, var(--ls-error) 16%, transparent);
        color: var(--ls-error);
      }
      .open .ico,
      .muted .ico {
        background: color-mix(in srgb, var(--ls-text-secondary) 18%, transparent);
        color: var(--ls-text-secondary);
      }
      ls-button {
        flex: none;
      }
      .muted .grow {
        color: var(--ls-text-secondary);
      }
    `]}constructor(){super(),this.t=e=>e}label(e){return this.t(`admin.setup.step_${e}`)}doneRow(e){return _`<div class="row done" data-step=${e.key}>
      <span class="ico">${w(`mdi:check`)}</span>
      <span class="grow">${this.label(e.key)}</span>
      ${e.summary===void 0?y:_`<span class="sec">${e.summary}</span>`}
    </div>`}problemRow(e){return _`<div class="row problem" data-step="problems" data-problem=${e.id}>
      <span class="ico">${w(`mdi:alert-circle-outline`)}</span>
      <span class="grow"
        ><b>${this.t(`admin.setup.fix_item`,{name:e.name})}</b><br /><span class="sec"
          >${e.message}</span
        ></span
      >
      <ls-button
        variant="filled"
        .label=${this.t(`admin.setup.fix`)}
        .accessibleLabel=${this.t(`admin.setup.fix_item`,{name:e.name})}
        @click=${()=>S(this,`ls-fix`,{id:e.id})}
      ></ls-button>
    </div>`}openRow(e,t,n){let r=e.key,i=r===`monitor`;return _`<div class="row open" data-step=${r}>
      <span class="ico">${t}</span>
      <span class="grow">${this.label(r)} <span class="sec">— ${this.t(`admin.setup.about_${r}`)}</span></span>
      <ls-button
        variant=${n?`filled`:`text`}
        .label=${this.t(i?`admin.setup.turn_off`:`admin.setup.start`)}
        .accessibleLabel=${i?this.t(`admin.setup.turn_off_monitor`):this.t(`admin.setup.start_step`,{step:this.label(r)})}
        @click=${e=>{let t=ii[r];i?S(this,`ls-monitor-only`,{enabled:!1,trigger:e.currentTarget}):t!==void 0&&S(this,`ls-navigate`,{section:t})}}
      ></ls-button>
    </div>`}laterRow(e,t){return _`<div class="row muted" data-step=${e.key}>
      <span class="ico">${t}</span><span class="grow">${this.label(e.key)}</span>
    </div>`}render(){let e=this.setup;if(e===void 0||e.complete)return y;let t=this.t,n=e.steps.some(e=>!e.done&&(e.problems?.length??0)>0),r=e.steps.find(e=>!e.done&&e.key!==`problems`),i=e.steps.flatMap((e,t)=>e.done?[this.doneRow(e)]:e.key===`problems`?(e.problems??[]).map(e=>this.problemRow(e)):e===r?[this.openRow(e,t+1,!n)]:[this.laterRow(e,t+1)]);return _`<ls-card
      .heading=${t(`admin.setup.title`)}
      .headingNote=${t(`admin.setup.count`,{done:e.done,total:e.total})}
      >${i}</ls-card
    >`}});var ai={ok:`mdi:check-circle`,warning:`mdi:alert-circle-outline`,error:`mdi:close-circle`,neutral:`mdi:information-outline`};C(`ls-status-pill`,class extends b{static{this.properties={tone:{type:String},label:{type:String},icon:{type:String}}}static{this.styles=o`
    ${T}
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
  `}constructor(){super(),this.tone=`neutral`,this.label=``}render(){let e=this.icon===void 0||this.icon===``?ai[this.tone]:this.icon;return _`<span class="pill ${this.tone}">${w(e)}<span>${this.label}</span></span>`}}),C(`ls-switch`,class extends b{static{this.properties={checked:{type:Boolean},disabled:{type:Boolean},label:{type:String},accessibleLabel:{type:String}}}static{this.styles=o`
    ${T}
    :host {
      display: inline-flex;
      align-items: center;
      flex: none;
      block-size: 24px;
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
  `}constructor(){super(),this._onClick=()=>{this.disabled||S(this,`ls-switch-change`,{checked:!this.checked})},this.checked=!1,this.disabled=!1,this.label=``,this.accessibleLabel=``}render(){return _`<button
      type="button"
      role="switch"
      aria-checked=${this.checked?`true`:`false`}
      aria-labelledby=${this.accessibleLabel===``&&this.label!==``?`label`:y}
      aria-label=${this.accessibleLabel===``?y:this.accessibleLabel}
      ?disabled=${this.disabled}
      @click=${this._onClick}
    >
      <span class="track" aria-hidden="true"><span class="thumb"></span></span>
      ${this.label===``?y:_`<span id="label">${this.label}</span>`}
    </button>`}focus(e){this.shadowRoot?.querySelector(`button`)?.focus(e)}});var oi={numberingSystem:`latn`};function si(e){let t={numeric:`always`,style:`short`,...oi};try{return new Intl.RelativeTimeFormat(e,t)}catch{return new Intl.RelativeTimeFormat(`en`,t)}}function ci(e,t){let n=Math.floor(e/60),r=e%60;return n===0?t(`duration.min`,{n:r}):r===0?t(`duration.hour`,{n}):t(`duration.hour_min`,{h:n,m:r})}function li(e,t,n){if(e===void 0)return``;let r=(Date.parse(e)-t.getTime())/1e3;return r>0?ci(Math.ceil(r/60),n):``}function ui(e,t,n,r){if(e===void 0)return``;let i=Date.parse(e);if(Number.isNaN(i))return``;let a=(i-t.getTime())/1e3;return a>0?`${function(e){let t=e.formatToParts(1234567,`minute`),n=t.findIndex(e=>e.type===`integer`);return t.slice(0,Math.max(n,0)).map(e=>e.value).join(``)}(si(n))}${ci(Math.ceil(a/60),r)}`:``}function di(e,t){let n=new Date(e);if(Number.isNaN(n.getTime()))return``;let r={timeStyle:`short`,...oi};try{return new Intl.DateTimeFormat(t,r).format(n)}catch{return new Intl.DateTimeFormat(`en`,r).format(n)}}function fi(e,t,n){let r=new Date(e);if(Number.isNaN(r.getTime()))return``;let i={weekday:`long`,day:`numeric`,month:`long`,...r.getFullYear()===t.getFullYear()?{}:{year:`numeric`},...oi};try{return new Intl.DateTimeFormat(n,i).format(r)}catch{return new Intl.DateTimeFormat(`en`,i).format(r)}}function pi(e,t){if(!e.startsWith(t))return;let n=e.slice(t.length),r=/^\d+$/.test(n)?Number(n):NaN;return r>0?r:void 0}function mi(e,t){if(e===`automatic`)return t(`override.automatic`);if(e===`keep_off`)return t(`override.keep_off`);let n=pi(e,`keep_on_`);return n===void 0?e:t(`override.keep_on`,{duration:ci(n,t)})}function hi(e){return e.loads.filter(e=>e.state===`shed`).length}function gi(e,t,n){if(e.paused_open_ended)return{tone:`neutral`,label:t(`shedding.paused_open`)};let r=e.paused_until===null?``:di(e.paused_until,n);if(r!==``)return{tone:`neutral`,label:t(`shedding.paused_until`,{time:r})};let i=hi(e);return i>0?{tone:`warning`,label:t(`admin.shedding.switched_off`,{n:i})}:{tone:`ok`,label:t(`admin.shedding.none`)}}C(`ls-admin-shedding-card`,class extends b{static{this.properties={overview:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[T,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      .row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        margin-block-start: var(--ls-space-2);
      }
      .grow {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      ls-card {
        block-size: 100%;
      }
      ls-button.danger {
        --ls-accent: var(--ls-error);
        margin-inline-start: calc(-1 * var(--ls-space-4));
      }
    `]}constructor(){super(),this.t=e=>e,this.lang=`en`}render(){let e=this.overview;if(e===void 0)return y;let{t,lang:n}=this,r=gi(e,t,n),i=t(`admin.shedding.monitor_only`);return _`<ls-card .heading=${t(`admin.shedding.title`)}>
      <ls-status-pill .tone=${r.tone} .label=${r.label}></ls-status-pill>
      <div class="row">
        <span class="grow">${i}</span>
        <ls-switch
          .checked=${e.monitor_only}
          .accessibleLabel=${i}
          @ls-switch-change=${e=>{e.stopPropagation(),S(this,`ls-monitor-only`,{enabled:e.detail.checked,trigger:e.currentTarget})}}
        ></ls-switch>
      </div>
      ${e.release_active?_`<ls-button
              class="danger"
              variant="text"
              .label=${t(`admin.action.cancel_release`)}
              @click=${e=>S(this,`ls-cancel-release`,{trigger:e.currentTarget})}
            ></ls-button>`:hi(e)>0?_`<ls-button
                class="danger"
                variant="text"
                .label=${t(`admin.action.release_all`)}
                @click=${e=>S(this,`ls-release-all`,{trigger:e.currentTarget})}
              ></ls-button>`:y}
    </ls-card>`}});var _i=e=>typeof e==`object`&&!!e&&!Array.isArray(e),O=e=>typeof e==`string`&&e!==``?e:void 0,ea=e=>e===1||e===-1?{sign:e}:{};function ta(e){let t=[],n=(e,n,r={})=>{e!==void 0&&!t.some(t=>t.entity_id===e)&&t.push({entity_id:e,...r,role:n})},r=Array.isArray(e.evidence)?e.evidence:[];for(let e of r)_i(e)&&n(O(e.entity_id),O(e.role)??`evidence`);let i=e.flow;_i(i)&&n(O(i.entity_id),`flow`,ea(i.sign));let a=e.voltage;_i(a)&&(n(O(a.voltage_entity),`voltage`),n(O(a.current_entity),`current`));let o=e.battery;_i(o)&&(n(O(o.soc_entity),`soc`),n(O(o.voltage_entity),`voltage`),n(O(o.power_entity),`power`,ea(o.power_sign)),n(O(o.capacity_entity),`capacity`));let s=Array.isArray(e.solar_entities)?e.solar_entities:[];for(let e of s)n(O(e),`solar`);return t}function na(e,t,n,r,i){let a=e=>new Intl.NumberFormat(i,{useGrouping:!1}).format(e);if(e===`options`){let e=t.margin_w;return typeof e==`number`?`${a(e)} W`:``}if(e===`source`)return`${O(t.kind)??``} · ${r(`admin.settings.sensors`,{count:a(ta(t).length)})}`;if(e===`input_group`)return r(`admin.settings.members`,{count:a(Array.isArray(t.members)?t.members.length:0)});if(e===`tier`){let e=typeof t.level==`number`?a(t.level):``,i=Array.isArray(t.allowed_sources)?t.allowed_sources.map(e=>n.tier_sources.find(t=>t.id===e)?.name??String(e)):[];return[r(`admin.tier.level`,{level:e}),i.join(`, `)].filter(e=>e!==``).join(` · `)}let o=_i(t.action)?O(t.action.kind):void 0;return[O(t.entity_id),o].filter(e=>e!==void 0).join(` · `)}var ra={grid:`mdi:transmission-tower`,solar:`mdi:white-balance-sunny`,battery:`mdi:battery`,generator:`mdi:generator-stationary`},ia=e=>ra[e]??`mdi:flash`;function aa(e,t,n,r){let i=e.sources.find(e=>e.id===t);if(i===void 0)return;let a=e.generators.find(e=>e.id===t),o=i.flow_w===null||i.flow_w===void 0?``:pr(i.flow_w,r,n);if(a!==void 0){let e=`generator.state.${a.state}`,t=n(e)===e?a.state:n(e),r=a.state===`running`;return{text:r&&o!==``?`${t} · ${o}`:t,tone:r?`ok`:`neutral`}}if(i.available===null)return{text:n(`admin.source.cant_tell`),tone:`neutral`};if(i.starting)return{text:n(`admin.source.starting`),tone:`neutral`};if(!i.available)return{text:n(`admin.source.not_live`),tone:`neutral`};if(i.kind===`battery`){let t=ri(e.battery,r,n);if(t!==``)return{text:t,tone:`ok`}}return{text:o===``?n(`admin.source.live`):o,tone:`ok`}}var oa={on:`ok`,shed:`warning`,locked_out:`error`};function sa(e,t,n,r,i){let a=e.loads.find(e=>e.id===t);if(a===void 0)return;if(a.state===`override`){if(a.override_mode===`keep_off`)return{text:r(`load.state_kept_off`),tone:`neutral`};let e=a.override_until===null?``:di(a.override_until,i);return e===``?{text:a.override_mode===null?r(`load.state_kept_on`):mi(`${a.override_mode}`,r),tone:`neutral`}:{text:r(`load.kept_on_until`,{time:e}),tone:`neutral`}}let o=[],s=`state.${a.state}`;o.push(a.state===`shed`?r(`tiers.state.switched_off`):r(s)===s?a.state:r(s));let c=a.reason_text??``;c!==``&&o.push(c);let l=li(a.eta??void 0,new Date(n),r);return l!==``&&o.push(r(`admin.load.back_in`,{eta:l})),{text:o.join(` · `),tone:oa[a.state]??`neutral`}}var ca=new Set([`running`,`starting`,`start_requested`]);C(`ls-admin-sources-card`,class extends b{static{this.properties={overview:{attribute:!1},errors:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[T,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      .row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        min-inline-size: 0;
        border-block-start: 1px solid var(--ls-divider);
      }
      .row:first-of-type {
        border-block-start: 0;
      }
      button.open {
        display: flex;
        flex: 1 1 auto;
        align-items: center;
        gap: var(--ls-space-3);
        min-inline-size: 0;
        min-block-size: 48px;
        padding-block: var(--ls-space-2);
        padding-inline: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        border-radius: var(--ls-radius);
      }
      button.open:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ico {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 28px;
        block-size: 28px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-accent) 16%, transparent);
        color: var(--ls-accent);
        --mdc-icon-size: 18px;
      }
      .ico.off {
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
      }
      .text {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .sec {
        display: block;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .chev {
        flex: none;
        color: var(--ls-text-secondary);
        --mdc-icon-size: 20px;
      }
      .chev:dir(rtl) {
        transform: scaleX(-1);
      }
      .empty {
        color: var(--ls-text-secondary);
      }
    `]}constructor(){super(),this.errors={},this.t=e=>e,this.lang=`en`}generatorOf(e){return this.overview?.generators.find(t=>t.id===e.id)}act(e,t,n,r){S(this,`ls-admin-action`,{action:e,entityId:t,trigger:r.currentTarget,fallback:()=>this.shadowRoot?.querySelector(`[data-source="${n}"] button.open`)})}button(e,t){if(t===void 0||t.entity_id===null)return y;let{t:n}=this,r=t.entity_id,i=e.name;if(t.state===`failed`)return _`<ls-button
        .label=${n(`admin.action.clear_failed_start`)}
        .accessibleLabel=${n(`admin.action.clear_failed_start_named`,{name:i})}
        @click=${t=>this.act(`clear_failed_start`,r,e.id,t)}
      ></ls-button>`;let a=ca.has(t.state);return!a&&t.state!==`idle`?y:_`<ls-button
      .label=${n(a?`admin.generator.stop`:`admin.generator.start`)}
      .accessibleLabel=${n(a?`admin.generator.stop_named`:`admin.generator.start_named`,{name:i})}
      @click=${t=>this.act(a?`generator_stop`:`generator_start`,r,e.id,t)}
    ></ls-button>`}row(e){let t=this.t,n=this.generatorOf(e),r=e.available===!0,i=Object.keys(this.errors[e.id]??{}).length>0,a=t=>S(this,`ls-fix`,{id:e.id,section:`sources`,trigger:t.currentTarget});return _`<div class="row" data-source=${e.id}>
      <button type="button" class="open" @click=${a}>
        <span class="ico ${r?``:`off`}">${w(ia(e.kind))}</span>
        <span class="text"
          ><b>${e.name}</b
          ><span class="sec"
            >${this.overview===void 0?``:aa(this.overview,e.id,t,this.lang)?.text??``}</span
          ></span
        >
        ${i?_`<ls-status-pill tone="error" .label=${t(`admin.source.problem`)}></ls-status-pill>`:y}
      </button>
      ${this.button(e,n)}
      <span class="chev" aria-hidden="true" @click=${a}>${w(`mdi:chevron-right`)}</span>
    </div>`}render(){let e=this.overview;if(e===void 0)return y;let t=this.t;return _`<ls-card .heading=${t(`admin.source.title`)}>
      ${e.sources.length===0?_`<div class="empty">${t(`admin.empty.sources`)}</div>`:e.sources.map(e=>this.row(e))}
    </ls-card>`}}),C(`ls-empty-state`,class extends b{static{this.properties={variant:{type:String},icon:{type:String},heading:{type:String},text:{type:String},actionLabel:{type:String}}}static{this.styles=o`
    ${T}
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
      color: var(--ls-text-secondary);
      --mdc-icon-size: 48px;
      font-size: 48px;
    }
    h3 {
      margin: 0;
      font-size: var(--ls-font-heading);
      font-weight: 500;
    }
    p {
      margin: 0;
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-body);
    }
  `}constructor(){super(),this.variant=`nothing-yet`,this.heading=``,this.text=``}render(){let e=this.icon!==void 0&&this.icon!==``,t=this.actionLabel!==void 0&&this.actionLabel!==``;return _`<div class="empty ${this.variant}">
      ${e?w(this.icon):y}
      <h3>${this.heading}</h3>
      <p>${this.text}</p>
      ${t?_`<ls-button
            variant="outlined"
            .label=${this.actionLabel}
            @click=${()=>S(this,`ls-empty-action`,{})}
          ></ls-button>`:y}
    </div>`}});var la={ok:`mdi:check-circle`,blocks:`mdi:close-circle`,info:`mdi:information-outline`};C(`ls-admin-load-why`,class extends b{static{this.properties={checks:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=E}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`}label(e){let t=this.t(`admin.check.${e}`);return t===`admin.check.${e}`?e:t}detail(e){return e.text!==null&&e.text!==``?e.text:Object.entries(e.params).map(([e,t])=>`${e}: ${String(t)}`).join(`, `)}eta(e){if(e.eta===null)return``;let t=ui(e.eta,this.now,this.lang,this.t);return t===``?``:this.t(`admin.why.eta`,{time:t})}render(){let e=Array.isArray(this.checks)?this.checks:[];if(e.length===0)return _`<div class="ls-text ls-secondary">${this.t(`admin.empty.checks`)}</div>`;let t=this.t;return _`<ul>
      ${e.map(e=>{let n=this.detail(e),r=this.eta(e);return _`<li class="ls-item">
          <div class="ls-row">
            <strong>${this.label(e.key)}</strong>
            <span class="ls-state ls-result-${e.result}"
              >${w(la[e.result]??`mdi:help-circle`)}<span
                >${t(`admin.result.${e.result}`)}</span
              ></span
            >
          </div>
          ${n===``?y:_`<div class="ls-text ls-secondary">${n}</div>`}
          ${r===``?y:_`<div class="ls-text ls-secondary">${r}</div>`}
        </li>`})}
    </ul>`}});var ua={on:`ok`,switched_off:`warning`,overload_only:`neutral`};C(`ls-admin-tiers-card`,class extends b{static{this.properties={overview:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},_open:{state:!0}}}static{this.styles=[T,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      .tier {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        padding-block: var(--ls-space-2);
      }
      .tier {
        margin-block-start: var(--ls-space-1);
      }
      .tier:first-of-type {
        margin-block-start: 0;
      }
      [data-tier] + [data-tier] {
        border-block-start: 1px solid var(--ls-divider);
        margin-block-start: var(--ls-space-2);
        padding-block-start: var(--ls-space-1);
      }
      .lvl {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        box-sizing: border-box;
        inline-size: 22px;
        block-size: 22px;
        border-radius: 50%;
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
        font-size: 12px;
        font-weight: 600;
      }
      .grow {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .load {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
        padding-block: var(--ls-space-1);
        padding-inline-start: var(--ls-space-8, 32px);
        min-inline-size: 0;
      }
      .load .grow {
        flex: 1 1 12ch;
      }
      .sr {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .sec {
        display: block;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      button.why {
        display: inline-flex;
        align-items: center;
        gap: var(--ls-space-1);
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: var(--ls-space-2);
        border: 0;
        border-radius: var(--ls-radius);
        background: transparent;
        color: var(--ls-accent);
        font: inherit;
        font-weight: 500;
        cursor: pointer;
      }
      button.why:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .why-box {
        margin-block: var(--ls-space-1) var(--ls-space-2);
        margin-inline: var(--ls-space-8, 32px) 0;
        padding: var(--ls-space-2) var(--ls-space-3);
        background: color-mix(in srgb, var(--ls-text-secondary) 10%, transparent);
        border-radius: 8px;
        font-size: var(--ls-font-small);
      }
    `]}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this._open=new Set}toggle(e){let t=new Set(this._open);t.delete(e)||t.add(e),this._open=t}line(e){return this.overview===void 0?``:sa(this.overview,e.id,this.now.getTime(),this.t,this.lang)?.text??``}load(e){let{t}=this,n=this._open.has(e.id),r=`why-${e.id}`,i=e.entity_id??null;return _`<div data-load=${e.id}>
      <div class="load">
        <span class="grow"><b>${e.name}</b><span class="sec">${this.line(e)}</span></span>
        ${e.state===`locked_out`&&i!==null?_`<ls-button
                .label=${t(`admin.action.clear_lockout`)}
                .accessibleLabel=${t(`admin.action.clear_lockout_named`,{name:e.name})}
                @click=${t=>S(this,`ls-admin-action`,{action:`clear_lockout`,entityId:i,trigger:t.currentTarget,fallback:()=>this.shadowRoot?.querySelector(`[data-load="${e.id}"] button.why`)})}
              ></ls-button>`:y}
        <button
          type="button"
          class="why"
          aria-expanded=${n?`true`:`false`}
          aria-controls=${r}
          aria-label=${t(`admin.load.why_toggle`,{name:e.name})}
          @click=${()=>this.toggle(e.id)}
        >
          ${t(`admin.load.why`)}${w(n?`mdi:chevron-up`:`mdi:chevron-down`)}
        </button>
      </div>
      <div id=${r}>
        ${n?_`<div class="why-box">
                <ls-admin-load-why .checks=${e.why} .t=${t} .lang=${this.lang} .now=${this.now}></ls-admin-load-why>
              </div>`:y}
      </div>
    </div>`}tier(e,t){let{t:n}=this,r=e?.state??`on`;return _`<div data-tier=${e?.id??`none`}>
      <div class="tier">
        ${e===void 0?_`<b class="grow">${n(`admin.load.tier_missing`)}</b>`:_`<span class="lvl" aria-hidden="true">${e.level}</span
                ><b class="grow"
                  ><span class="sr">${n(`admin.tier.level`,{level:e.level})}: </span>${e.name}</b
                >
                <ls-status-pill
                  .tone=${ua[r]??`neutral`}
                  .label=${n(`tiers.state.${r}`)}
                ></ls-status-pill>`}
      </div>
      ${t.map(e=>this.load(e))}
    </div>`}render(){let e=this.overview;if(e===void 0)return y;let t=this.t,n=[...e.tiers].sort((e,t)=>e.level-t.level),r=new Set(n.map(e=>e.id)),i=e.loads.filter(e=>!r.has(e.tier_id));return _`<ls-card .heading=${t(`admin.tiers.title`)}>
      ${n.length===0&&i.length===0?_`<ls-empty-state
              icon="mdi:layers-outline"
              .heading=${t(`admin.empty.tiers`)}
              .text=${t(`admin.section.tiers.intro`)}
              .actionLabel=${t(`admin.tiers.create`)}
              @ls-empty-action=${()=>S(this,`ls-navigate`,{section:`tiers`})}
            ></ls-empty-state>`:y}
      ${n.map(t=>this.tier(t,e.loads.filter(e=>e.tier_id===t.id)))}
      ${i.length===0?y:this.tier(void 0,i)}
    </ls-card>`}});function k(e,t){let n=`admin.error.${t}`,r=e(n);return r===n?e(`admin.error.unknown`,{code:t}):r}function da(e){return e.errorKeys??[e.key,e.key.split(`.`)[0]??e.key]}function fa(e,t){let n=new Map,r=[];for(let[i,a]of Object.entries(e)){let e=t.findIndex(e=>e.visible&&e.errorKeys.includes(i));e===-1||n.has(e)?r.push(a):n.set(e,a)}return{byField:n,top:r}}function pa(e,t,n){let r={};for(let t of[e.sources,e.input_groups,e.tiers,e.loads])for(let[e,n]of Object.entries(t))r[e]=String(n.name??``);r.options=n(`admin.settings.section.options`);let i=[];for(let e of[...Object.keys(r).filter(e=>e!==`options`),`options`]){let a=Object.values(t[e]??{})[0],o=r[e];a!==void 0&&o!==void 0&&i.push({id:e,name:o,message:k(n,a)})}return i}function ma(e,t,n,r){let i=Object.keys(e.sources).length,a=pa(e,t,r),o=[{key:`sources`,done:i>0,...i>0?{summary:r(`admin.setup.sources_count`,{n:i})}:{}},{key:`problems`,done:a.length===0,...a.length>0?{problems:a}:{}},{key:`tiers`,done:Object.keys(e.tiers).length>0},{key:`loads`,done:Object.keys(e.loads).length>0},{key:`monitor`,done:!n}],s=o.filter(e=>e.done).length;return{done:s,total:5,complete:s===5,steps:o}}C(`ls-admin-overview`,class extends b{static{this.properties={overview:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},stored:{attribute:!1},storedErrors:{attribute:!1}}}static{this.styles=[...E,o`
      .ls-cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
        gap: var(--ls-gap);
        margin-block-end: var(--ls-gap);
      }
      .ls-cards > ls-admin-setup-card,
      .ls-cards > ls-admin-sources-card,
      .ls-cards > ls-admin-tiers-card,
      .ls-cards > ls-admin-details-card {
        grid-column: 1 / -1;
      }
    `]}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this.storedErrors={}}render(){let e=this.overview;if(e===void 0)return y;let t=this.t,n=this.stored===void 0?void 0:ma(this.stored,this.storedErrors,e.monitor_only,t),r=this.stored===void 0?{}:this.storedErrors;return _`
      <div class="ls-cards">
        ${n===void 0||n.complete?y:_`<ls-admin-setup-card .setup=${n} .t=${t}></ls-admin-setup-card>`}
        <ls-admin-power-card .overview=${e} .t=${t} .lang=${this.lang}></ls-admin-power-card>
        <ls-admin-shedding-card .overview=${e} .t=${t} .lang=${this.lang}></ls-admin-shedding-card>
        <ls-admin-sources-card .overview=${e} .errors=${r} .t=${t} .lang=${this.lang}></ls-admin-sources-card>
        <ls-admin-tiers-card .overview=${e} .now=${this.now} .t=${t} .lang=${this.lang}></ls-admin-tiers-card>
        <ls-admin-details-card .overview=${e} .t=${t} .lang=${this.lang}></ls-admin-details-card>
      </div>
    `}}),C(`ls-admin-menu`,class extends b{static{this.properties={anyShed:{type:Boolean},releaseActive:{type:Boolean},t:{attribute:!1},_open:{state:!0}}}static{this.styles=[T,o`
      :host {
        position: relative;
        display: inline-block;
      }
      .trigger {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
      }
      .menu {
        position: absolute;
        inset-inline-end: 0;
        inset-block-start: 100%;
        z-index: 5;
        inline-size: max-content;
        min-inline-size: 220px;
        max-inline-size: min(320px, 90vw);
        padding-block: 6px;
        background: var(--ls-surface);
        color: var(--ls-text);
        border: 1px solid var(--ls-divider);
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }
      .item {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        inline-size: 100%;
        box-sizing: border-box;
        text-align: start;
        border: 0;
        border-radius: 0;
        padding-block: 9px;
        padding-inline: 16px;
        background: transparent;
        color: var(--ls-text);
        font-weight: 400;
      }
      .item:focus-visible {
        outline-offset: -2px;
      }
      .item[aria-disabled="true"] {
        opacity: 0.5;
        cursor: default;
      }
    `]}constructor(){super(),this._onOutside=e=>{e.composedPath().includes(this)||this._close(!1)},this.anyShed=!1,this.releaseActive=!1,this.t=e=>e,this._open=!1}focus(){this.shadowRoot?.querySelector(`.trigger`)?.focus()}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener(`click`,this._onOutside,!0)}_entries(){let{t:e}=this;return[{action:`export`,label:e(`admin.menu.export`),disabled:!1},this.releaseActive?{action:`cancel_release`,label:e(`admin.action.cancel_release`),disabled:!1}:{action:`release_all`,label:e(`admin.menu.release_all`),disabled:!this.anyShed},{action:`open_in_ha`,label:e(`admin.settings.open_in_ha`),disabled:!1}]}_items(){return[...this.shadowRoot?.querySelectorAll(`[role=menuitem]`)??[]]}async _show(e=!1){this._open=!0,document.addEventListener(`click`,this._onOutside,!0),await this.updateComplete;let t=this._items();(e?t[t.length-1]:t[0])?.focus()}_close(e){this._open&&(this._open=!1,document.removeEventListener(`click`,this._onOutside,!0),e&&this.updateComplete.then(()=>this.focus()))}_onTrigger(){this._open?this._close(!0):this._show()}_onTriggerKey(e){this._open||(e.key===`ArrowDown`||e.key===`Enter`?(e.preventDefault(),this._show()):e.key===`ArrowUp`&&(e.preventDefault(),this._show(!0)))}_onMenuKey(e){let t=this._items(),n=t.indexOf(e.target),r=n=>{e.preventDefault(),t[(n+t.length)%t.length]?.focus()};switch(e.key){case`ArrowDown`:r(n+1);break;case`ArrowUp`:r(n-1);break;case`Home`:r(0);break;case`End`:r(t.length-1);break;case`Escape`:e.preventDefault(),e.stopPropagation(),this._close(!0);break;case`Tab`:this._close(!1)}}_choose(e){e.disabled||(this._close(!0),S(this,`ls-menu`,{action:e.action}))}render(){return _`<button
        type="button"
        class="trigger"
        aria-label=${this.t(`admin.menu.more`)}
        aria-haspopup="menu"
        aria-controls="ls-menu"
        aria-expanded=${this._open?`true`:`false`}
        @click=${()=>this._onTrigger()}
        @keydown=${e=>this._onTriggerKey(e)}
      >
        ${w(`mdi:dots-vertical`)}
      </button>
      ${this._open?_`<div
              class="menu"
              id="ls-menu"
              role="menu"
              aria-label=${this.t(`admin.menu.more`)}
              @keydown=${e=>this._onMenuKey(e)}
            >
              ${this._entries().map(e=>_`<button
                    type="button"
                    class="item"
                    role="menuitem"
                    aria-disabled=${e.disabled?`true`:y}
                    @click=${()=>this._choose(e)}
                  >
                    ${e.label}
                  </button>`)}
            </div>`:y}`}});var ha=[`overview`,`sources`,`tiers`,`loads`,`activity`,`options`],ga={overview:`admin.nav.overview`,sources:`admin.settings.section.sources`,tiers:`admin.settings.section.tiers`,loads:`admin.settings.section.loads`,activity:`admin.nav.activity`,options:`admin.settings.section.options`};function _a(e){return e===`sources`||e===`tiers`||e===`loads`||e===`options`}function eo(e,t){let{working:n}=e;if(t===`options`)return`options`;if(t in n.sources||t in n.input_groups)return`sources`;if(t in n.tiers)return`tiers`;if(t in n.loads)return`loads`}function to(e){let t=new URLSearchParams(e),n=t.get(`section`),r=t.get(`item`);return{section:ha.find(e=>e===n),item:r===null||r===``?void 0:r}}function no(e,t){let n=new URLSearchParams(e);for(let[e,r]of[[`section`,t.section],[`item`,t.item]])r===void 0||r===``?n.delete(e):n.set(e,r);let r=n.toString();return r===``?``:`?${r}`}var ro={overview:`mdi:view-dashboard-outline`,sources:`mdi:flash`,tiers:`mdi:format-list-numbered`,loads:`mdi:power-plug`,activity:`mdi:timer-outline`,options:`mdi:cog`};C(`ls-admin-nav`,class extends b{static{this.properties={current:{attribute:!1},badges:{attribute:!1},variant:{type:String},t:{attribute:!1}}}static{this.styles=[T,o`
      :host {
        display: block;
      }
      nav {
        display: flex;
        flex-direction: column;
      }
      button {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        inline-size: 100%;
        min-block-size: 48px;
        text-align: start;
        border: 0;
        background: transparent;
        color: var(--ls-text);
        font: inherit;
      }
      .side {
        gap: 2px;
        padding: 6px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .side button {
        gap: var(--ls-space-2);
        padding-block: 10px;
        padding-inline: 8px;
        border-radius: 10px;
      }
      .side button[aria-current="page"] {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
        color: var(--ls-accent);
        font-weight: 500;
      }
      .list {
        padding-block: 4px;
        padding-inline: 10px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .list button {
        padding-block: 12px;
        padding-inline: 4px;
        border-radius: 0;
        border-block-start: 1px solid var(--ls-divider);
      }
      .list button:first-child {
        border-block-start: 0;
      }
      .label {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: normal;
      }
      .sr-only {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      ls-status-pill {
        flex: none;
        white-space: nowrap;
      }
      .chevron {
        color: var(--ls-text-secondary);
      }
      :host(:dir(rtl)) .chevron {
        transform: scaleX(-1);
      }
    `]}constructor(){super(),this.current=void 0,this.badges={},this.variant=`side`,this.t=e=>e}render(){return _`<nav class=${this.variant}>
      ${ha.map(e=>{let t=this.badges[e];return _`<button
          type="button"
          data-section=${e}
          aria-current=${this.current===e?`page`:y}
          @click=${()=>S(this,`ls-navigate`,{section:e})}
        >
          ${w(ro[e])}
          <span class="label">${this.t(ga[e])}</span>
          ${t===void 0?y:_`<span class="sr-only">${t.accessible??t.label}</span
                  ><ls-status-pill aria-hidden="true" .tone=${t.tone} .label=${t.label}></ls-status-pill>`}
          ${this.variant===`list`?_`<span class="chevron">${w(`mdi:chevron-right`)}</span>`:y}
        </button>`})}
    </nav>`}}),C(`ls-segmented`,class extends b{static{this.properties={options:{attribute:!1},value:{type:String},label:{type:String},disabled:{type:Boolean}}}static{this.styles=o`
    ${T}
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
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
  `}constructor(){super(),this._onKey=e=>{if(this.disabled||this.options.length===0)return;let t=[...this.shadowRoot?.querySelectorAll(`button`)??[]],n=t.indexOf(e.target);if(n===-1)return;let r=this.options.length-1,i=this._isRtl()?`ArrowLeft`:`ArrowRight`,a=this._isRtl()?`ArrowRight`:`ArrowLeft`,o;if(e.key===i||e.key===`ArrowDown`)o=n===r?0:n+1;else if(e.key===a||e.key===`ArrowUp`)o=n===0?r:n-1;else if(e.key===`Home`)o=0;else if(e.key===`End`)o=r;else return;e.preventDefault(),t[o]?.focus(),this._select(this.options[o].value)},this.options=[],this.value=``,this.label=``,this.disabled=!1}render(){let e=this.options.findIndex(e=>e.value===this.value),t=e===-1?0:e;return _`<div class="group" role="radiogroup" aria-label=${this.label===``?y:this.label} @keydown=${this._onKey}>
      ${this.options.map((n,r)=>_`<button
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
    </div>`}_select(e){this.disabled||S(this,`ls-segmented-change`,{value:e})}_isRtl(){return this.closest(`[dir]`)?.getAttribute(`dir`)===`rtl`||getComputedStyle(this).direction===`rtl`}});var io=[`applied`,`would`,`refused`,`failed`],ao={applied:`ok`,would:`neutral`,refused:`error`,failed:`error`},oo={tier_off:`mdi:format-list-numbered`,tier_on:`mdi:format-list-numbered`,gen_start:`mdi:engine`,gen_stop:`mdi:engine`,floor_reset:`mdi:battery-alert`},so=`mdi:power-plug`,co=new Set([`gen_start`,`gen_stop`]);function lo(e){return e.startsWith(`would_`)?`would`:e===`applied`||e===`already_off`||e===`was_off`||e===`no_snapshot`?`applied`:e===`snapshot_unavailable`?`refused`:`failed`}C(`ls-admin-trace`,class extends b{static{this.properties={records:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},target:{state:!0},outcome:{state:!0},showForget:{state:!0}}}static{this.styles=[...E,o`
      :host {
        display: block;
      }
      .ls-filters {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-3);
        margin-block-end: var(--ls-space-3);
      }
      .ls-target {
        display: inline-flex;
        align-items: center;
        gap: var(--ls-space-2);
        font-size: var(--ls-font-small);
      }
      ls-segmented {
        flex: 1 1 320px;
        min-inline-size: 0;
      }
      /* On a phone the five words wrap at the space, never inside a word. */
      ls-segmented::part(segment) {
        overflow-wrap: normal;
        word-break: normal;
        min-inline-size: min-content;
        padding-inline: var(--ls-space-1);
      }
      .ls-check {
        display: inline-flex;
        align-items: center;
        gap: var(--ls-space-2);
        min-block-size: 48px;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .ls-check input {
        inline-size: 20px;
        block-size: 20px;
        margin: 0;
      }
      .ls-day {
        margin-block: var(--ls-space-3) var(--ls-space-1);
        margin-inline: 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        font-weight: 500;
      }
      section.ls-group:first-child .ls-day {
        margin-block-start: 0;
      }
      li.ls-row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        padding-block: var(--ls-space-2);
        border-block-end: 0;
        border-block-start: 1px solid var(--ls-divider);
      }
      .ls-time {
        flex: none;
        inline-size: 56px;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        white-space: nowrap;
      }
      .ls-action-icon {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        inline-size: 28px;
        block-size: 28px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-text-secondary) 16%, transparent);
        color: var(--ls-text-secondary);
        --mdc-icon-size: 16px;
      }
      .ls-action-icon.ls-generator {
        background: color-mix(in srgb, var(--ls-info) 16%, transparent);
        color: var(--ls-info);
      }
      .ls-what {
        flex: 1 1 0;
        min-inline-size: 0;
      }
      .ls-title {
        overflow-wrap: anywhere;
      }
      .ls-reason {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
      li.ls-row ls-status-pill {
        flex: none;
      }
    `]}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this.target=`all`,this.outcome=`all`,this.showForget=!1}targetName(e){return e.target_name===``?this.t(`admin.trace.target_removed`):e.target_name}rowTitle(e){let t=`admin.trace.action.${e.action}`,n=this.targetName(e),r=this.t(t,{target:n});return r===t?`${n}: ${e.action}`:r}sentence(e){let[t=``]=Array.from(e);return t.toLocaleUpperCase(this.lang)+e.slice(t.length)}dayOf(e){let t=new Date(e);if(Number.isNaN(t.getTime()))return{key:``,heading:``};let n=new Date(this.now);n.setDate(n.getDate()-1);let r=t.toDateString();return r===this.now.toDateString()?{key:r,heading:this.t(`admin.trace.day.today`)}:r===n.toDateString()?{key:r,heading:this.t(`admin.trace.day.yesterday`)}:{key:r,heading:fi(e,this.now,this.lang)}}groups(e){let t=[];for(let n of e){let e=this.dayOf(n.time),r=t[t.length-1];r!==void 0&&r.key===e.key?r.records.push(n):t.push({...e,records:[n]})}return t}row(e){let t=lo(e.outcome),n=oo[e.action]??so,r=co.has(e.action);return _`<li class="ls-row ls-item" data-action=${e.action}>
      <time class="ls-time" datetime=${e.time}>${di(e.time,this.lang)}</time>
      <span class="ls-action-icon ${r?`ls-generator`:``}">${w(n)}</span>
      <div class="ls-what">
        <div class="ls-title">${this.rowTitle(e)}</div>
        ${e.reason_text===``?y:_`<div class="ls-reason">${this.sentence(e.reason_text)}</div>`}
      </div>
      <ls-status-pill .tone=${ao[t]} .label=${this.t(`admin.trace.filter.${t}`)}></ls-status-pill>
    </li>`}showAll(){this.target=`all`,this.outcome=`all`}render(){let e=this.t,t=(Array.isArray(this.records)?this.records:[]).filter(e=>this.showForget||e.action!==`forget`),n=new Map;for(let e of t)n.has(e.target)||n.set(e.target,this.targetName(e));let r=t.filter(e=>(this.target===`all`||e.target===this.target)&&(this.outcome===`all`||lo(e.outcome)===this.outcome)).sort((e,t)=>t.seq-e.seq),i=[{value:`all`,label:e(`admin.trace.filter.all`)},...io.map(t=>({value:t,label:e(`admin.trace.filter.${t}`)}))];return _`
      <div class="ls-filters">
        <label class="ls-target"
          >${e(`admin.trace.filter_target`)}
          <select
            name="target"
            .value=${this.target}
            @change=${e=>this.target=e.target.value}
          >
            <option value="all">${e(`admin.trace.filter.all`)}</option>
            ${[...n].sort((e,t)=>e[1].localeCompare(t[1],this.lang)).map(([e,t])=>_`<option value=${e} ?selected=${e===this.target}>${t}</option>`)}
          </select></label
        >
        <ls-segmented
          .options=${i}
          .value=${this.outcome}
          .label=${e(`admin.trace.filter_outcome`)}
          @ls-segmented-change=${e=>this.outcome=e.detail.value}
        ></ls-segmented>
        <label class="ls-check"
          ><input
            type="checkbox"
            name="forget"
            .checked=${this.showForget}
            @change=${e=>this.showForget=e.target.checked}
          />${e(`admin.trace.show_forget`)}</label
        >
      </div>
      <ls-card>
        ${t.length===0?_`<ls-empty-state
                variant="nothing-yet"
                icon="mdi:history"
                .heading=${e(`admin.trace.empty.nothing.title`)}
                .text=${e(`admin.trace.empty.nothing.text`)}
              ></ls-empty-state>`:r.length===0?_`<ls-empty-state
                  variant="no-results"
                  icon="mdi:filter-off-outline"
                  .heading=${e(`admin.trace.empty.none.title`)}
                  .text=${e(`admin.trace.empty.none.text`)}
                  .actionLabel=${e(`admin.trace.show_all`)}
                  @ls-empty-action=${()=>this.showAll()}
                ></ls-empty-state>`:this.groups(r).map(e=>_`<section class="ls-group">
                      ${e.heading===``?y:_`<h3 class="ls-day">${e.heading}</h3>`}
                      <ul>
                        ${e.records.map(e=>this.row(e))}
                      </ul>
                    </section>`)}
      </ls-card>
    `}}),C(`ls-admin-status-card`,class extends b{static{this.properties={overview:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[T,o`
      :host {
        display: block;
      }
      .sec {
        margin-block-start: var(--ls-space-2);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.t=e=>e,this.lang=`en`}render(){let e=this.overview;if(e===void 0)return y;let{t,lang:n}=this,r=gi(e,t,n),i=gr(e),a=[i===``?t(`admin.power.unknown`):i,ei(e,n,t,!1)];return e.monitor_only&&a.push(t(`admin.status.monitor_only`)),_`<ls-card>
      <ls-status-pill .tone=${r.tone} .label=${r.label}></ls-status-pill>
      <div class="sec">
        ${a.filter(e=>e!==``).map((e,t)=>_`${t===0?y:` · `}<bdi>${e}</bdi>`)}
      </div>
    </ls-card>`}}),C(`ls-admin-change-bar`,class extends b{static{this.properties={count:{type:Number},problems:{type:Number},canSave:{type:Boolean},saving:{type:Boolean},busy:{type:Boolean},notice:{type:String},conflict:{type:Boolean},conflictNames:{attribute:!1},narrow:{type:Boolean},t:{attribute:!1}}}static{this.styles=[...E,o`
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
        margin-block-start: var(--ls-space-3);
        padding-block: 8px;
        padding-inline: 12px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: 12px;
        box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.06);
      }
      .ls-bar.ls-narrow {
        flex-wrap: wrap;
      }
      .ls-bar-text {
        flex: 1 1 16ch;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-bar-problem {
        color: var(--ls-error);
      }
      .ls-bar-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
      }
      .ls-bar button {
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 14px;
        border: 0;
        border-radius: 24px;
        background: transparent;
        color: var(--ls-accent);
        font-weight: 500;
      }
      .ls-bar button.ls-bar-save {
        background: var(--ls-accent);
        color: var(--text-primary-color, #fff);
      }
      .ls-bar button:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .ls-conflict {
        font-weight: 600;
      }
    `]}constructor(){super(),this.count=0,this.problems=0,this.canSave=!1,this.saving=!1,this.busy=!1,this.notice=`none`,this.conflict=!1,this.conflictNames=[],this.narrow=!1,this.t=e=>e}tell(e){S(this,e,void 0)}counts(){let{t:e}=this,t=this.count===1?e(`admin.settings.count_one`):e(`admin.settings.count`,{count:this.count});return this.problems===0?_`${t}`:_`${t} · <span class="ls-bar-problem">${this.problems===1?e(`admin.settings.problem_count_one`):e(`admin.settings.problem_count`,{count:this.problems})}</span>`}render(){let{t:e}=this;return _`<div class=${`ls-bar ${this.narrow?`ls-narrow`:``}`} role="region" aria-label=${e(`admin.settings.changes_region`)}>
      ${this.conflict?_`<div class="ls-bar-text ls-conflict" role="alert">
              ${w(`mdi:alert-circle-outline`)} ${e(`admin.settings.conflict`)}
              <bdi>${this.conflictNames.join(`, `)}</bdi>
            </div>`:y}
      <div class="ls-bar-text" role="status" aria-live="polite">${this.counts()}</div>
      <div class="ls-bar-actions">
        ${this.conflict?_`<button type="button" ?disabled=${this.busy} @click=${()=>this.tell(`ls-reload`)}>
                ${e(`admin.settings.reload`)}
              </button>`:y}
        ${this.conflict&&this.notice===`conflict`?_`<button type="button" @click=${()=>this.tell(`ls-keep-editing`)}>
                ${e(`admin.settings.keep_editing`)}
              </button>`:y}
        ${this.problems>0&&!this.conflict?_`<button type="button" @click=${()=>this.tell(`ls-show-problems`)}>
                ${e(`admin.settings.show`)}
              </button>`:y}
        <button type="button" ?disabled=${this.busy} @click=${()=>this.tell(`ls-discard`)}>
          ${e(`admin.settings.discard`)}
        </button>
        <button type="button" class="ls-bar-save" ?disabled=${!this.canSave} @click=${()=>this.tell(`ls-save`)}>
          ${this.saving?e(`admin.settings.saving`):e(`admin.settings.save`)}
        </button>
      </div>
    </div>`}});var uo=(e,t,n)=>{let r=new Map;for(let i=t;i<=n;i++)r.set(e[i],i);return r},fo=un(class extends dn{constructor(e){if(super(e),e.type!==ln.CHILD)throw Error(`repeat() can only be used in text expressions`)}dt(e,t,n){let r;n===void 0?n=t:t!==void 0&&(r=t);let i=[],a=[],o=0;for(let t of e)i[o]=r?r(t,o):o,a[o]=n(t,o),o++;return{values:a,keys:i}}render(e,t,n){return this.dt(e,t,n).values}update(e,[t,n,r]){let i=er(e),{values:a,keys:o}=this.dt(t,n,r);if(!Array.isArray(i))return this.ut=o,a;let s=this.ut??=[],c=[],l,u,d=0,f=i.length-1,p=0,m=a.length-1;for(;d<=f&&p<=m;)if(i[d]===null)d++;else if(i[f]===null)f--;else if(s[d]===o[p])c[p]=x(i[d],a[p]),d++,p++;else if(s[f]===o[m])c[m]=x(i[f],a[m]),f--,m--;else if(s[d]===o[m])c[m]=x(i[d],a[m]),hn(e,c[m+1],i[d]),d++,m--;else if(s[f]===o[p])c[p]=x(i[f],a[p]),hn(e,i[d],i[f]),f--,p++;else if(l===void 0&&(l=uo(o,p,m),u=uo(s,d,f)),l.has(s[d])){if(l.has(s[f])){let t=u.get(o[p]),n=t===void 0?null:i[t];if(n===null){let t=hn(e,i[d]);x(t,a[p]),c[p]=t}else c[p]=x(n,a[p]),hn(e,i[d],n),i[t]=null;p++}else tr(i[f]),f--}else tr(i[d]),d++;for(;p<=m;){let t=hn(e,c[m+1]);x(t,a[p]),c[p++]=t}for(;d<=f;){let e=i[d++];e!==null&&tr(e)}return this.ut=o,_n(e,c),v}}),po=`load_shedder`,mo=50,ho=/[ً-ٰٟـ]/g;function go(e){return e.replace(ho,``).toLowerCase()}function _o(e,t){let n=e.states[t];if(n===void 0)return t;let r=n.attributes.friendly_name;return typeof r==`string`&&r.trim()!==``?r:t.split(`.`).slice(1).join(`.`).replaceAll(`_`,` `)}function es(e,t){let n=t.device_class===void 0?void 0:[t.device_class].flat();return Object.values(e.states).filter(r=>{let i=r.entity_id;if(e.entities[i]?.platform===po||t.domains!==void 0&&!t.domains.includes(i.split(`.`)[0]??``))return!1;if(n!==void 0){let e=r.attributes.device_class;if(typeof e!=`string`||!n.includes(e))return!1}if(t.units!==void 0){let e=r.attributes.unit_of_measurement;if(typeof e!=`string`||!t.units.includes(e))return!1}return!0})}function ts(e){let t=e.attributes.friendly_name;return typeof t==`string`&&t.trim()!==``?t:e.entity_id.split(`.`).slice(1).join(`.`).replaceAll(`_`,` `)}function ns(e,t,n=mo,r){let i=go(t.trim()),a=e.filter(e=>{if(i===``)return!0;let t=e.attributes.friendly_name;return go(`${typeof t==`string`?t:``} ${e.entity_id}`).includes(i)}),o=new Intl.Collator(r);return a.sort((e,t)=>o.compare(ts(e),ts(t))||e.entity_id.localeCompare(t.entity_id)),{matches:a.slice(0,n),more:a.length>n}}var A=e=>typeof e==`object`&&!!e&&!Array.isArray(e),j=e=>typeof e==`string`,rs=e=>Array.isArray(e)?e.filter(A):[],is=e=>rs(e).filter(e=>j(e.id)),as=(e,t=``)=>j(e)?e:t,M=e=>j(e)?e:null,os=e=>typeof e==`number`&&Number.isFinite(e)?e:0,ss=e=>e===!0;function cs(e){return{...e,reason:M(e.reason),text:M(e.text),eta:M(e.eta),params:A(e.params)?e.params:{}}}var ls=new Set([`on`,`switched_off`,`overload_only`]);function us(e){let t=e.enabled!==!1,n=typeof e.state==`string`&&ls.has(e.state)?e.state:t?`on`:`overload_only`;return{...e,level:os(e.level),enabled:t,state:n}}function ds(e){let t=e.voltage_v,n=typeof t==`number`&&Number.isFinite(t)?t:null;return{...e,voltage_v:n}}var fs=e=>typeof e==`number`&&Number.isFinite(e)?e:null;function ps(e){return A(e)?{...e,target_a:fs(e.target_a),target_w:fs(e.target_w),limit_kind:e.limit_kind===`inverter`?`inverter`:`breaker`,binding:e.binding===`w`||e.binding===`a`?e.binding:null}:null}function ms(e){let t=rs(e.why).filter(e=>j(e.key)&&j(e.result)).map(cs);return{...e,why:t,tier_level:os(e.tier_level),entity_id:M(e.entity_id),reason_text:M(e.reason_text),eta:M(e.eta),override_mode:M(e.override_mode),override_until:M(e.override_until)}}function hs(e){return{...e,entity_id:M(e.entity_id)}}function gs(e){var t,n;let r=A(e)?e:{};return{...r,supply:(t=r.supply,n=A(t)?t:{},{state:as(n.state,`undetermined`),source:as(n.source),candidates:Array.isArray(n.candidates)?n.candidates.filter(j):[],evidence:as(n.evidence)}),sources:is(r.sources).map(ds),generators:is(r.generators).map(hs),active_headroom:ps(r.active_headroom),tiers:is(r.tiers).map(us),loads:is(r.loads).map(ms),shed_level:os(r.shed_level),overload:ss(r.overload),monitor_only:ss(r.monitor_only),release_active:ss(r.release_active),paused_open_ended:ss(r.paused_open_ended)}}function _s(e){return{...e,reason_params:A(e.reason_params)?e.reason_params:{},reason_text:j(e.reason_text)?e.reason_text:e.text}}async function ec(e){return rs((await e.callWS({type:`load_shedder/admin/sites`})).sites).filter(e=>j(e.entry_id)&&j(e.name))}function tc(e,t,n){return e.connection.subscribeMessage(e=>n(A(e)&&e.removed===!0?{removed:!0}:gs(e)),{type:`load_shedder/admin/subscribe_overview`,entry_id:t},{resubscribe:!1})}function nc(e,t,n){return e.connection.subscribeMessage(e=>{var t,r;return n((t=A(e)?e:{},r={records:rs(t.records).filter(e=>typeof e.seq==`number`&&j(e.text)).map(_s)},t.reset===!0&&(r.reset=!0),t.removed===!0&&(r.removed=!0),r))},{type:`load_shedder/admin/subscribe_trace`,entry_id:t},{resubscribe:!1})}function rc(e,t){return e.callWS({type:`load_shedder/admin/export`,entry_id:t})}function ic(e,t){return e.callWS({type:`load_shedder/admin/config/get`,entry_id:t})}function ac(e,t,n){return e.callWS({type:`load_shedder/admin/config/validate`,entry_id:t,changes:n})}function oc(e,t,n,r){return e.callWS({type:`load_shedder/admin/config/save`,entry_id:t,changes:n,base_revision:r})}async function sc(e,t){return(await e.callWS({type:`load_shedder/admin/live_values`,entities:t})).values??[]}function cc(e,t,n){return e.callWS({type:`load_shedder/admin/config/suggest_load`,entry_id:t,...n})}function lc(e){return typeof e==`object`&&!!e&&`errors`in e&&`sensor`in e}function uc(e,t,n){return e.callWS({type:`load_shedder/admin/config/suggest_source`,entry_id:t,kind:n})}function dc(e,t,n){return e.callWS({type:`load_shedder/admin/config/infer_source`,entry_id:t,...n})}function fc(e,t,n){return e.callWS({type:`load_shedder/admin/config/infer_group`,entry_id:t,...n})}async function pc(e,t){try{let n=(await e.callWS({type:`config_entries/get_single`,entry_id:t})).config_entry?.state;return j(n)?n:null}catch{return null}}function mc(e){return A(e)&&j(e.code)?e.code:void 0}var hc=new Set([`monitor_only`,`group_id`]),gc=[[`source`,`sources`],[`input_group`,`input_groups`],[`tier`,`tiers`],[`load`,`loads`]];function N(e,t){return gc.find(([,n])=>t in e.working[n])?.[1]}function _c(e){return{stored:e,working:{options:structuredClone(e.options),sources:structuredClone(e.sources),input_groups:structuredClone(e.input_groups),tiers:structuredClone(e.tiers),loads:structuredClone(e.loads)},added:{},removed:new Set,removalSets:{},addedWith:{}}}function P(e){return e===``||e==null||Array.isArray(e)&&e.length===0}function F(e,t){if(e===t)return!0;if(Array.isArray(e)||Array.isArray(t))return Array.isArray(e)&&Array.isArray(t)&&e.length===t.length&&e.every((e,n)=>F(e,t[n]));if(typeof e==`object`&&typeof t==`object`&&e!==null&&t!==null){let n=e,r=t,i=Object.keys(n);return i.length===Object.keys(r).length&&i.every(e=>e in r&&F(n[e],r[e]))}return!1}var el=e=>typeof e==`object`&&!!e&&!Array.isArray(e),tl=`evidence:`;function nl(e){let t=e.evidence;return Array.isArray(t)?t:[]}function I(e,t){let[n,r]=t.split(`.`,2);if(r===void 0)return e[t];let i=n??``;if(i.startsWith(tl)){let t=i.slice(9),n=nl(e).find(e=>el(e)&&e.role===t);return n===void 0?void 0:n[r]}let a=e[i];return el(a)?a[r]:void 0}function rl(e,t,n,r){let i=[...nl(e)],a=i.findIndex(e=>el(e)&&e.role===t);if(P(r)&&a<0)return e;if(P(r)&&n===`entity_id`)i.splice(a,1);else if(a<0)i.push({role:t,[n]:r});else{let e={...i[a]};P(r)?delete e[n]:e[n]=r,i[a]=e}let o={...e};return i.length===0?delete o.evidence:o.evidence=i,o}function L(e,t,n){let[r,i]=t.split(`.`,2),a=r??``;if(i!==void 0&&a.startsWith(tl))return rl(e,a.slice(9),i,n);let o={...e};if(i===void 0)return P(n)?delete o[t]:o[t]=n,o;let s=el(o[a])?{...o[a]}:{};return P(n)?delete s[i]:s[i]=n,Object.keys(s).length===0?delete o[a]:o[a]=s,o}var il=[`flow`,`voltage`,`battery`];function al(e,t){if(e!==`source`)return t;let n=[],r=new Set;for(let e of t){let[t,i]=e.key.split(`.`,2),a;e.key.startsWith(tl)?a=`evidence`:i!==void 0&&il.includes(t??``)&&(a=t),a===void 0?n.push(e):r.has(a)||(r.add(a),n.push({key:a}))}return n}function ol(e,t){return(e===void 0?void 0:I(e,t.key))??t.default}var sl=e=>e.filter(e=>!hc.has(e.key));function cl(e,t,n,r){if(!P(n.name))return n;if(t===`load`&&typeof n.entity_id==`string`)return{...n,name:r(n.entity_id)};if(t===`input_group`&&Array.isArray(n.members)&&n.members.length>0){let t=e=>typeof e==`string`&&e.trim()!==``,r=n.members.map(n=>{let r=e.working.sources[String(n)]?.name,i=e.stored.sources[String(n)]?.name;return t(r)?r:t(i)?i:String(n)});return{...n,name:r.join(` / `)}}return n}function ll(e,t){let n={};for(let r of sl(e)){let e=I(t,r.key);P(e)||(n=L(n,r.key,e))}return n}function ul(e,t,n){let r={},i=[];for(let a of sl(e)){let e=I(n,a.key),o=ol(t,a);if(P(e)){if(a.clearable===!1)continue;P(t===void 0?void 0:I(t,a.key))||i.push(a.key)}else F(e,o)||(r[a.key]=e)}return{set:r,unset:i}}function dl(e,t,n){let r=[],i=[],a=[];for(let[o,s]of gc){for(let[a,c]of Object.entries(e.working[s])){if(e.removed.has(a))continue;let l=cl(e,o,c,n);if(a in e.added){let e=ll(t(o,l),l);o===`source`&&typeof l.kind==`string`&&(e.kind=l.kind),r.push({op:`add`,type:o,id:a,data:e});continue}let{set:u,unset:d}=ul(t(o,l),e.stored[s][a],l);(Object.keys(u).length>0||d.length>0)&&i.push({op:`update`,id:a,set:u,unset:d})}for(let t of Object.keys(e.stored[s]))e.removed.has(t)&&a.push({op:`remove`,id:t})}let o={items:[...r,...i,...a]},s=ul(t(`options`,e.working.options),e.stored.options,e.working.options);return(Object.keys(s.set).length>0||s.unset.length>0)&&(o.options=s),o}var fl=`0123456789ABCDEFGHJKMNPQRSTVWXYZ`;function R(){let e=Date.now(),t=``;for(let n=0;n<10;n++)t=fl.charAt(e%32)+t,e=Math.floor(e/32);let n=crypto.getRandomValues(new Uint8Array(16)),r=``;for(let e of n)r+=fl.charAt(e&31);return t+r}var z={band_max:{"%":100,V:1e3},error_codes:`action_required.allowed_sources_required.band_hysteresis.band_incomplete.battery_exists.battery_level_required.cap_required.entity_in_use.evidence_required.hold_needs_switch.house_load_entity_required.invalid_duration.invalid_format.invalid_position_map.invalid_state_map.level_in_use.member_in_other_group.members_required.min_v_above_nominal.name_required.out_of_range.preferred_required.preset_needs_percent.rated_required.role_taken.sensor_unusable.threshold_required.tier_missing.tolerant_incomplete.value_required`.split(`.`),input_group:{"input_present.entity_id":{domains:[`sensor`,`binary_sensor`]},"input_present.max_age_s":{default:120,max:86400,min:1,step:1,unit:`s`},"input_present.on_states":{default:[`on`]},"input_present.threshold":{max:1e6,min:0,step:`any`},members:{multiple:!0},mode:{choices:[`manual`,`ats`],default:`manual`},name:{},"position.entity_id":{domains:[`sensor`,`select`,`binary_sensor`]},preferred:{}},load:{current_entity:{device_class:[`current`],domains:[`sensor`]},entity_id:{domains:[`switch`,`input_boolean`,`light`,`fan`,`humidifier`,`climate`,`water_heater`,`number`,`input_number`,`select`,`input_select`]},min_off_s:{max:86400,min:0,step:1,unit:`s`},min_on_s:{max:86400,min:0,step:1,unit:`s`},name:{},order:{max:9999,min:1,step:1},override_allowed:{default:!0},power_entity:{device_class:[`power`],domains:[`sensor`]},rated_w:{max:1e6,min:0,step:`any`,unit:`W`},related_entities:{default:[],multiple:!0},surge_factor:{max:20,min:1,step:`any`},tier_id:{}},load_defaults_by_domain:{climate:{min_off_s:300,min_on_s:0,override_allowed:!0,surge_factor:3},fan:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},humidifier:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:3},input_boolean:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},input_number:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},input_select:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},light:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},number:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},select:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},switch:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},water_heater:{min_off_s:300,min_on_s:0,override_allowed:!0,surge_factor:1}},nominal_v_by_country:{CA:120,JP:100,LB:220,MX:120,TW:110,US:120},nominal_v_default:230,options:{battery_floor_pct:{default:20,max:100,min:0,step:1,unit:`%`},"house_load.entity_id":{domains:[`sensor`]},"house_load.mode":{choices:[`none`,`measured`,`derived`,`sum_of_loads`],default:`none`},margin_w:{default:0,max:1e5,min:0,step:1,unit:`W`},monitor_only:{default:!0},nominal_v:{max:500,min:50,step:1,unit:`V`},notify_rate_limit_s:{default:3600,max:86400,min:0,step:1,unit:`s`},notify_targets:{default:[],domains:[`notify`],multiple:!0},override_durations_min:{choices:[`15`,`30`,`60`,`120`,`240`],default:[60,120],multiple:!0},pause_durations_min:{choices:[`15`,`30`,`60`,`120`,`240`],default:[60,120],multiple:!0},restore_gap_s:{default:30,max:3600,min:0,step:1,unit:`s`},settle_s:{default:5,max:600,min:0,step:1,unit:`s`},slow_sensor_warn_s:{default:5,max:600,min:1,step:1,unit:`s`}},presets:{aggressive:[45,60],balanced:[35,50],conservative:[25,40]},source:{"battery.capacity_kwh":{max:1e5,min:.1,step:`any`,unit:`kWh`},"battery.inverter_limit_w":{max:1e7,min:1,step:`any`,unit:`W`},"battery.inverter_output_entity":{device_class:[`power`],domains:[`sensor`]},"battery.power_sign":{choices:[1,-1],default:1},"cap.inverter_enforced":{default:!1},"cap.inverter_limit_entity":{domains:[`number`,`sensor`]},"cap.max_current_a":{max:1e4,min:.1,step:`any`,unit:`A`},"cap.max_power_w":{max:1e7,min:1,step:`any`,unit:`W`},"cap.profile":{choices:[`strict`,`tolerant`],default:`strict`},"cap.target_pct":{default:90,max:100,min:1,step:1,unit:`%`},"cap.tolerant_duration_s":{max:86400,min:1,step:`any`,unit:`s`},"cap.tolerant_over_pct":{max:100,min:1,step:`any`,unit:`%`},"evidence:hint.entity_id":{domains:[`sensor`,`select`,`binary_sensor`]},"evidence:line_live.max_age_s":{default:120,max:86400,min:1,step:1,unit:`s`},"evidence:line_live.on_states":{default:[`on`]},"evidence:line_live.threshold":{max:1e6,min:0,step:`any`},"flow.max_age_s":{default:120,max:86400,min:1,step:1,unit:`s`},"flow.sign":{choices:[1,-1],default:1},"flow.threshold":{max:1e6,min:0,step:`any`},"generator.cooldown_s":{default:180,max:604800,min:0,step:1,unit:`s`},"generator.fail_start_s":{default:90,max:604800,min:0,step:1,unit:`s`},"generator.fail_stop_s":{default:300,max:604800,min:0,step:1,unit:`s`},"generator.household_may_start":{default:!1},"generator.max_run_s":{max:604800,min:0,step:1,unit:`s`},"generator.min_run_s":{default:1800,max:604800,min:0,step:1,unit:`s`},"generator.output_entity":{domains:[`switch`,`input_boolean`,`button`,`input_button`,`script`]},"generator.output_mode":{choices:[`hold`,`pulse`],default:`hold`},"generator.quiet_end":{},"generator.quiet_start":{},"generator.quiet_start_load_above_w":{max:1e7,min:0,step:`any`,unit:`W`},"generator.quiet_start_soc_below":{max:100,min:0,step:`any`,unit:`%`},"generator.rest_s":{default:0,max:604800,min:0,step:1,unit:`s`},"generator.start_load_above_w":{max:1e7,min:0,step:`any`,unit:`W`},"generator.start_permission_entity":{domains:[`binary_sensor`,`input_boolean`,`switch`]},"generator.start_soc_below":{max:100,min:0,step:`any`,unit:`%`},"generator.starting":{domains:[`sensor`,`select`,`binary_sensor`]},"generator.stop_load_below_w":{max:1e7,min:0,step:`any`,unit:`W`},"generator.stop_soc_above":{max:100,min:0,step:`any`,unit:`%`},"generator.stop_when_source_available":{},"generator.warmup_s":{default:60,max:604800,min:0,step:1,unit:`s`},name:{},sensors:{domains:[`sensor`,`binary_sensor`,`select`],multiple:!0},"voltage.min_v":{max:500,min:10,step:`any`,unit:`V`},"voltage.nominal_v":{max:500,min:50,step:`any`,unit:`V`},"voltage.pf_estimate":{default:.85,max:1,min:.1,step:.01}},tier:{allowed_sources:{multiple:!0},band_applies_on:{default:[`battery`],multiple:!0},level:{max:999,min:1,step:1},name:{},permission_entity:{domains:[`binary_sensor`,`input_boolean`,`schedule`]},preset:{choices:[`none`,`conservative`,`balanced`,`aggressive`]},restore_above:{max:100,min:0,step:`any`,unit:`%`},shed_below:{max:100,min:0,step:`any`,unit:`%`},stale_policy:{choices:[`hold`,`shed`],default:`hold`},surplus_min_w:{max:1e6,min:0,step:`any`,unit:`W`}}},pl=0;C(`ls-admin-entity-picker`,class extends b{static{this.properties={hass:{attribute:!1},filter:{attribute:!1},multiple:{type:Boolean},value:{attribute:!1},usedBy:{attribute:!1},label:{type:String},error:{type:String},t:{attribute:!1},lang:{type:String},disabled:{type:Boolean},open:{state:!0},query:{state:!0},active:{state:!0}}}static{this.styles=[...E,o`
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
    `]}constructor(){super(),this.uid=`ls-picker-${pl++}`,this.filter={},this.multiple=!1,this.value=null,this.usedBy={},this.label=``,this.error=``,this.t=e=>e,this.lang=`en`,this.disabled=!1,this.open=!1,this.query=``,this.active=-1}updated(e){!e.has(`active`)||!this.open||this.active<0||this.renderRoot.querySelector(`#${this.uid}-opt-${this.active}`)?.scrollIntoView({block:`nearest`})}chosen(){return Array.isArray(this.value)?this.value:typeof this.value==`string`&&this.value!==``?[this.value]:[]}shown(){return this.open?ns(es(this.hass,this.filter),this.query,void 0,this.lang):{matches:[],more:!1}}emit(e){S(this,`ls-field-change`,{value:e})}close(){this.open=!1,this.query=``,this.active=-1}pick(e){if(this.multiple){let t=this.chosen();this.emit(t.includes(e)?t.filter(t=>t!==e):[...t,e])}else this.emit(e);this.close()}removeId(e){this.emit(this.multiple?this.chosen().filter(t=>t!==e):null)}onInput(e){this.query=e.target.value,this.open=!0,this.active=-1}onKey(e){let t=this.shown().matches.length;switch(e.key){case`ArrowDown`:case`ArrowUp`:{if(e.preventDefault(),!this.open){this.open=!0;return}if(t===0)return;let n=e.key===`ArrowDown`?1:-1;this.active=this.active<0?n===1?0:t-1:Math.min(t-1,Math.max(0,this.active+n));return}case`Home`:case`End`:if(!this.open||t===0)return;e.preventDefault(),this.active=e.key===`Home`?0:t-1;return;case`Enter`:{if(!this.open)return;e.preventDefault();let t=this.shown().matches[this.active];t!==void 0&&this.pick(t.entity_id);return}case`Escape`:if(!this.open)return;e.preventDefault(),e.stopPropagation(),this.close()}}onBlur(){this.close(),S(this,`ls-field-blur`,void 0)}renderChip(e){let t=this.hass.states[e]!==void 0,n=_o(this.hass,e);return _`<span class="ls-chip"
      >${t?_`<span>${n}</span> <bdi class="ls-secondary">${e}</bdi>`:_`<bdi>${e}</bdi> <span class="ls-missing">⚠ ${this.t(`admin.picker.missing`)}</span>`}<button
        type="button"
        aria-label=${this.t(`admin.picker.remove`,{name:t?n:e})}
        ?disabled=${this.disabled}
        @click=${()=>this.removeId(e)}
      >
        ✕
      </button></span
    >`}renderOption(e,t,n){let r=e.entity_id,i=this.usedBy[r],a=e.attributes.unit_of_measurement,o=`${e.state}${typeof a==`string`&&a!==``?` ${a}`:``}`,s=n.includes(r),c=this.multiple?s:t===this.active;return _`<div
      id="${this.uid}-opt-${t}"
      class="ls-option ${t===this.active?`ls-active`:``}"
      role="option"
      aria-selected=${c?`true`:`false`}
      @click=${()=>this.pick(r)}
    >
      ${s?_`<span aria-hidden="true">✓</span>`:y}
      <span>${_o(this.hass,r)}</span>
      <bdi class="ls-secondary">${r}</bdi>
      <span class="ls-secondary" dir="ltr">${o}</span>
      ${i===void 0?y:_`<span class="ls-secondary">${this.t(`admin.picker.used_by`,{name:i})}</span>`}
    </div>`}render(){let e=this.chosen(),{matches:t,more:n}=this.shown(),r=`${this.uid}-list`,i=`${this.uid}-error`;return _`<div class="ls-field">
      <label class="ls-field-label" for=${this.uid}>${this.label}</label>
      ${e.length===0?y:_`<div class="ls-chips">${e.map(e=>this.renderChip(e))}</div>`}
      <div class="ls-combo">
        <input
          id=${this.uid}
          type="text"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          aria-expanded=${this.open?`true`:`false`}
          aria-controls=${r}
          aria-activedescendant=${this.open&&this.active>=0?`${this.uid}-opt-${this.active}`:y}
          aria-invalid=${this.error===``?y:`true`}
          aria-describedby=${this.error===``?y:i}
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
          aria-multiselectable=${this.multiple?`true`:y}
          ?hidden=${!this.open}
          @mousedown=${e=>e.preventDefault()}
        >
          ${t.map((t,n)=>this.renderOption(t,n,e))}
          ${this.open&&t.length===0?_`<div class="ls-note">${this.t(`admin.picker.no_match`)}</div>`:y}
          ${n?_`<div class="ls-note">${this.t(`admin.picker.narrow`)}</div>`:y}
        </div>
      </div>
      ${this.error===``?y:_`<div id=${i} class="ls-error" role="alert">
              <span aria-hidden="true">⚠</span><span>${this.error}</span>
            </div>`}
    </div>`}});var ml=50,hl=1e3;C(`ls-admin-live-value`,class extends b{static{this.properties={hass:{attribute:!1},entities:{attribute:!1},t:{attribute:!1},values:{state:!0},failed:{state:!0}}}static{this.styles=[...E,o`
      li {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.seen={},this.lastCall={},this.seq={},this.waiting=new Set,this.entities=[],this.t=e=>e,this.values={},this.failed={}}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.timer),this.timer=void 0}willUpdate(e){if(e.has(`entities`)){let t=new Map((e.get(`entities`)??[]).map(e=>[e.entity_id,e.sign??1])),n=new Map(this.entities.map(e=>[e.entity_id,e.sign??1])),r=e=>t.has(e)&&t.get(e)===n.get(e);this.values=Object.fromEntries(Object.entries(this.values).filter(([e])=>r(e))),this.failed=Object.fromEntries(Object.entries(this.failed).filter(([e])=>r(e)));for(let e of[...this.waiting])n.has(e)||this.waiting.delete(e);for(let e of Object.keys(this.seq))r(e)||(this.seq[e]=(this.seq[e]??0)+1);for(let e of n.keys())r(e)||this.waiting.add(e)}if(e.has(`hass`)&&this.hass!==void 0)for(let{entity_id:e}of this.entities)this.hass.states[e]!==this.seen[e]&&this.waiting.add(e);(e.has(`entities`)||e.has(`hass`))&&this.flushWaiting()}flushWaiting(){let e=Date.now(),t=[],n=1/0;for(let r of this.waiting){let i=(this.lastCall[r]??-1/0)+hl-e;i<=0?t.push(r):n=Math.min(n,i)}for(let e of t)this.waiting.delete(e);t.length>0&&this.request(t),clearTimeout(this.timer),this.timer=void 0,this.waiting.size>0&&(this.timer=setTimeout(()=>{this.timer=void 0,this.flushWaiting()},n))}request(e){if(this.hass===void 0)return;let t=Date.now(),n=[...new Set(e)],r=new Map(this.entities.map(e=>[e.entity_id,e.sign]));for(let e=0;e<n.length;e+=ml){let i=n.slice(e,e+ml),a=new Map;for(let e of i)this.lastCall[e]=t,this.seen[e]=this.hass.states[e],this.seq[e]=(this.seq[e]??0)+1,a.set(e,this.seq[e]);let o=i.map(e=>{let t=r.get(e);return t===void 0?{entity_id:e}:{entity_id:e,sign:t}}),s=e=>this.seq[e]===a.get(e);sc(this.hass,o).then(e=>{let t={...this.values},n={...this.failed},r=new Map(e.map(e=>[e.entity_id,e]));for(let e of i){if(!s(e))continue;let i=r.get(e);i===void 0?n[e]=!0:(t[e]=i,delete n[e])}this.values=t,this.failed=n},()=>{let e={...this.failed};for(let t of i)s(t)&&(e[t]=!0);this.failed=e})}}render(){return this.entities.length===0?y:_`<ul>
      ${this.entities.map(e=>{let t=e.entity_id;return _`<li><bdi>${t}</bdi> · ${this.failed[t]?_`<span>⚠ ${this.t(`admin.live.unavailable`)}</span>`:_`<span dir="ltr">${this.values[t]?.text??`…`}</span>`}</li>`})}
    </ul>`}});var gl=(e,t)=>{let n=t?.name;return typeof n==`string`&&n!==``?n:e},_l=e=>Array.isArray(e?.members)?e.members.map(String):[];function eu(e,t){let n=[];for(let r of _l(t)){let t=e.working.sources[r]?.kind;(t===`grid`||t===`generator`)&&n.push({id:r,kind:t})}return n}var tu=[`sensor`,`binary_sensor`];C(`ls-admin-group-input`,class extends b{static{this.properties={env:{attribute:!1},busy:{state:!0},failed:{state:!0}}}static{this.styles=[...E,o`
      :host {
        display: block;
      }
      .ls-status,
      .ls-error {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      .ls-error {
        color: var(--ls-error);
      }
    `]}constructor(){super(),this.seq=0,this.busy=!1,this.failed=!1}willUpdate(e){e.has(`env`)&&this.env!==void 0&&this.lastReset!==this.env.resetKey&&(this.lastReset=this.env.resetKey,this.seq++,this.busy=!1,this.failed=!1)}get current(){let e=this.env.item.input_present,t=typeof e==`object`&&e?e.entity_id:null;return typeof t==`string`&&t!==``?t:null}stage(e){S(this,`ls-piece-update`,{key:`input_present`,value:e})}async onPick(e){e.stopPropagation();let t=++this.seq;this.busy=!1,this.failed=!1;let n=e.detail.value;if(typeof n!=`string`||n===``)return this.stage(null);let{env:r}=this;if(r.entryId!==void 0){this.busy=!0;try{let e=await fc(r.hass,r.entryId,{members:eu(r.draft,r.item),input_entity:n});if(t!==this.seq)return;if(this.busy=!1,e.input_present===null){this.failed=!0;return}this.stage(e.input_present)}catch{if(t!==this.seq)return;this.busy=!1,this.failed=!0}}}render(){let{env:e}=this;return e===void 0?y:_`<ls-admin-entity-picker
        .hass=${e.hass}
        .filter=${{domains:tu}}
        .usedBy=${e.usedBy??{}}
        .value=${this.current}
        .label=${e.t(`admin.field.input_group.input_present.entity_id`)}
        .error=${``}
        .t=${e.t}
        .lang=${e.lang}
        @ls-field-change=${this.onPick}
      ></ls-admin-entity-picker>
      <ls-admin-live-value
        .hass=${e.hass}
        .entities=${this.current===null?[]:[{entity_id:this.current}]}
        .t=${e.t}
      ></ls-admin-live-value>
      ${this.busy?_`<div class="ls-status" role="status">${e.t(`admin.settings.working`)}</div>`:y}
      ${this.failed?_`<div class="ls-error" role="alert">${k(e.t,`infer_failed`)}</div>`:y}`}});var B=e=>`⁨${e}⁩`,nu=e=>e.map(B).join(`, `);C(`ls-admin-state-map`,class extends b{static{this.properties={key:{type:String},label:{type:String},states:{attribute:!1},value:{attribute:!1},choices:{attribute:!1},t:{attribute:!1},lang:{type:String},disabled:{type:Boolean}}}static{this.styles=[...E,o`
      :host {
        display: block;
      }
      fieldset {
        margin: 0;
        padding: 0;
        border: none;
        min-inline-size: 0;
      }
      legend {
        padding: 0;
        font-weight: 600;
      }
      .ls-state {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      .ls-state-name {
        flex: 1 1 8em;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      select {
        box-sizing: border-box;
        flex: 1 1 10em;
        min-block-size: 48px;
        min-inline-size: 0;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.key=``,this.label=``,this.states=[],this.value={},this.choices=[],this.t=e=>e,this.lang=`en`,this.disabled=!1}get map(){return this.value??{}}get rows(){let e=Object.keys(this.map);return[...e,...this.states.filter(t=>!e.includes(t))]}onChange(e,t){let n={};for(let r of this.rows){let i=r===e?t:this.map[r];i!==void 0&&i!==``&&(n[r]=i)}S(this,`ls-piece-update`,{key:this.key,value:Object.keys(n).length===0?null:n})}updated(){this.shadowRoot?.querySelectorAll(`select`).forEach(e=>{e.value=this.map[e.dataset.state??``]??``})}render(){return _`<fieldset>
      ${this.label===``?y:_`<legend>${this.label}</legend>`}
      ${this.rows.map(e=>_`<div class="ls-state">
            <span class="ls-state-name"><bdi>${e}</bdi></span>
            <select
              data-state=${e}
              aria-label=${this.t(`admin.settings.state_map.state`,{state:e})}
              ?disabled=${this.disabled}
              @change=${t=>this.onChange(e,t.target.value)}
            >
              <option value="">${this.t(`admin.settings.state_map.unmapped`)}</option>
              ${this.choices.map(e=>_`<option value=${e.value}>${e.label}</option>`)}
            </select>
          </div>`)}
    </fieldset>`}});var ru=[`sensor`,`select`,`binary_sensor`],iu=e=>typeof e==`object`&&!!e&&!Array.isArray(e);C(`ls-admin-group-position`,class extends b{static{this.properties={env:{attribute:!1},states:{state:!0},busy:{state:!0},failed:{state:!0}}}static{this.styles=[...E,o`
      :host {
        display: block;
      }
      ls-admin-state-map {
        margin-block-start: 8px;
      }
      .ls-status,
      .ls-error {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      .ls-error {
        color: var(--ls-error);
      }
    `]}constructor(){super(),this.seq=0,this.asked=null,this.states=null,this.busy=!1,this.failed=!1}willUpdate(e){e.has(`env`)&&this.env!==void 0&&this.lastReset!==this.env.resetKey&&(this.lastReset=this.env.resetKey,this.seq++,this.asked=null,this.states=null,this.busy=!1,this.failed=!1)}updated(e){if(!e.has(`env`)||this.env===void 0)return;let t=this.position===null?null:String(this.position.entity_id);t!==null&&t!==this.asked&&this.states?.entity!==t&&this.learn(t)}async learn(e){let{env:t}=this;if(t.entryId===void 0)return;this.asked=e;let n=++this.seq;try{let r=await fc(t.hass,t.entryId,{members:eu(t.draft,t.item),position_entity:e});if(n!==this.seq||r.position===null)return;this.states={entity:e,list:r.position.states}}catch{}}get position(){let e=this.env.item.position;return iu(e)&&typeof e.entity_id==`string`&&e.entity_id!==``?e:null}stage(e){S(this,`ls-piece-update`,{key:`position`,value:e})}async onPick(e){e.stopPropagation();let t=++this.seq;this.busy=!1,this.failed=!1;let n=e.detail.value;if(typeof n!=`string`||n===``)return this.states=null,this.stage(null);let{env:r}=this;if(r.entryId!==void 0){this.busy=!0;try{let e=await fc(r.hass,r.entryId,{members:eu(r.draft,r.item),position_entity:n});if(t!==this.seq)return;if(this.busy=!1,e.position===null){this.failed=!0;return}let{entity_id:i,states:a,map:o}=e.position;this.states={entity:i,list:a},this.stage({entity_id:i,role:`position`,...Object.keys(o).length===0?{}:{state_map:o}})}catch{if(t!==this.seq)return;this.busy=!1,this.failed=!0}}}onMap(e){e.stopPropagation();let t=this.position;if(t===null)return;let{state_map:n,...r}=t,i=e.detail.value;this.stage(iu(i)?{...r,state_map:i}:r)}render(){let{env:e}=this;if(e===void 0)return y;let t=this.position,n=t===null?null:String(t.entity_id),r=this.states!==null&&this.states.entity===n?this.states.list:[],i=iu(t?.state_map)?t.state_map:null,a=_l(e.item).map(t=>({value:t,label:B(gl(t,e.draft.working.sources[t]))}));return _`<ls-admin-entity-picker
        .hass=${e.hass}
        .filter=${{domains:ru}}
        .usedBy=${e.usedBy??{}}
        .value=${n}
        .label=${e.t(`admin.settings.position_sensor`)}
        .error=${``}
        .t=${e.t}
        .lang=${e.lang}
        @ls-field-change=${this.onPick}
      ></ls-admin-entity-picker>
      <ls-admin-live-value
        .hass=${e.hass}
        .entities=${n===null?[]:[{entity_id:n}]}
        .t=${e.t}
      ></ls-admin-live-value>
      ${this.busy?_`<div class="ls-status" role="status">${e.t(`admin.settings.working`)}</div>`:y}
      ${this.failed?_`<div class="ls-error" role="alert">${k(e.t,`infer_failed`)}</div>`:y}
      ${t===null?y:_`<ls-admin-state-map
              key="state_map"
              .label=${e.t(`admin.settings.position_map`)}
              .states=${r}
              .value=${i}
              .choices=${a}
              .t=${e.t}
              .lang=${e.lang}
              @ls-piece-update=${this.onMap}
            ></ls-admin-state-map>`}`}});function V(e){let t={};return e.min!==void 0&&(t.min=e.min),e.max!==void 0&&(t.max=e.max),e.step!==void 0&&(t.step=e.step),e.unit!==void 0&&(t.unit=e.unit),e.default!==void 0&&(t.default=e.default),t}function H(e){let t={};return e.domains!==void 0&&(t.domains=e.domains),e.device_class!==void 0&&(t.device_class=e.device_class),t}function au(e,t){return t.map(t=>({value:t,label:`admin.field.choice.${e}.${t}`}))}var ou=z.input_group,su=e=>`admin.field.input_group.${e}`,cu=e=>ou[e]??{},lu=(e,t)=>{let n=t?.name;return typeof n==`string`&&n!==``?n:e},uu=e=>Array.isArray(e.members)?e.members.map(String):[],du=e=>{let{sources:t,input_groups:n}=e.draft.working,r=new Set(Object.entries(n).filter(([t])=>t!==e.id&&!e.draft.removed.has(t)).flatMap(([,e])=>uu(e))),i=new Set(uu(e.item));return Object.entries(t).filter(([t,n])=>i.has(t)?!0:!e.draft.removed.has(t)&&[`grid`,`generator`].includes(String(n.kind))&&!r.has(t)).map(([e,t])=>({value:e,label:lu(e,t)}))},fu=e=>uu(e.item).map(t=>({value:t,label:lu(t,e.draft.working.sources[t])})),pu=e=>(t,n)=>I(n,e)!==void 0,mu=e=>t=>{t.stopPropagation(),e(t.detail.key,t.detail.value)},hu={topic:`input`,key:`input_present`,errorKeys:[`input_present`],refs:[`input_present.entity_id`,`input_present.role`,`input_present.threshold`,`input_present.on_states`,`input_present.max_age_s`],render:(e,t)=>_`<ls-admin-group-input .env=${e} @ls-piece-update=${mu(t)}></ls-admin-group-input>`},gu={topic:`position`,key:`position`,errorKeys:[`position`],refs:[`position`],render:(e,t)=>_`<ls-admin-group-position .env=${e} @ls-piece-update=${mu(t)}></ls-admin-group-position>`},_u=(e,t)=>({key:e,control:`number`,topic:`input`,label:su(e),errorKeys:[e,`input_present`],...V(cu(e)),...t}),ed={type:`input_group`,topics:[`members`,`input`,`mode`,`position`],fields:[{key:`name`,control:`text`,topic:`members`,label:su(`name`)},{key:`members`,control:`choice`,multiple:!0,topic:`members`,label:su(`members`),choices:du},_u(`input_present.threshold`,{visible:pu(`input_present.threshold`)}),_u(`input_present.on_states`,{control:`text`,multiple:!0,visible:pu(`input_present.on_states`)}),_u(`input_present.max_age_s`,{visible:pu(`input_present.entity_id`)}),{key:`mode`,control:`choice`,topic:`mode`,label:su(`mode`),choices:au(`group_mode`,[`manual`,`ats`]),default:cu(`mode`).default},{key:`preferred`,control:`choice`,topic:`mode`,label:su(`preferred`),choices:fu,visible:(e,t)=>(t.mode??`manual`)===`ats`}],special:[hu,gu]},td={en:`en`,ar:`ar-u-nu-arab`,fr:`fr`};function nd(e){return e.replace(/[٠-٩۰-۹]/g,e=>{let t=e.charCodeAt(0);return String(t>=1776?t-1776:t-1632)})}var rd=/^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/;function id(e,t){let n=nd(e).replace(/[\s\u00a0\u202f\u061c\u200e\u200f]/g,``);if(n===``)return null;if(n=n.replace(/\u2212/g,`-`),t===`en`){if(n.includes(`,`)){if(!rd.test(n))return`invalid`;n=n.replace(/,/g,``)}n=n.replace(/\u066b/g,`.`).replace(/\u066c/g,``)}else n=n.replace(/\u066c/g,``).replace(/[\u066b,]/g,`.`);if(!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(n))return`invalid`;let r=Number(n);return Number.isFinite(r)?r:`invalid`}function ad(e,t){return new Intl.NumberFormat(td[t],{useGrouping:!1,maximumFractionDigits:6}).format(e)}function od(e,t){let n=nd(e).replace(/[\s  ؜‎‏]/g,``);if(n===``)return null;let r=/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(n);if(r===null)return`invalid`;let[i,a,o]=[Number(r[1]),Number(r[2]),Number(r[3]??0)];if(i>23||a>59||o>59)return`invalid`;let s=e=>String(e).padStart(2,`0`);return`${s(i)}:${s(a)}:${s(o)}`}function sd(e,t){if(typeof e!=`string`)return``;let n=/^(\d{2}):(\d{2})/.exec(e);if(n===null)return``;let r=new Intl.NumberFormat(td[t],{useGrouping:!1,minimumIntegerDigits:2});return`${r.format(Number(n[1]))}:${r.format(Number(n[2]))}`}var cd=0;C(`ls-admin-field`,class extends b{static{this.properties={control:{type:String},multiple:{type:Boolean},label:{type:String},value:{attribute:!1},shownDefault:{attribute:!1},isDefault:{type:Boolean},unit:{type:String},step:{type:String},scale:{type:Number},choices:{attribute:!1},error:{type:String},t:{attribute:!1},lang:{type:String},disabled:{type:Boolean},resetKey:{attribute:!1},held:{state:!0},addText:{state:!0},addInvalid:{state:!0}}}static{this.styles=[...E,o`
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
    `]}constructor(){super(),this.uid=`ls-field-${cd++}`,this.pending=!1,this.lastEmitted=void 0,this.control=`text`,this.multiple=!1,this.label=``,this.value=null,this.shownDefault=null,this.isDefault=!1,this.unit=``,this.step=``,this.scale=1,this.choices=[],this.error=``,this.t=e=>e,this.lang=`en`,this.disabled=!1,this.held=null,this.addText=``,this.addInvalid=!1}willUpdate(e){this.hasUpdated&&(e.has(`value`)&&JSON.stringify(this.value)!==JSON.stringify(this.lastEmitted)||e.has(`resetKey`))&&(this.held=null,this.addText=``,this.addInvalid=!1,this.lastEmitted=void 0,this.setPending(!1))}connectedCallback(){super.connectedCallback(),(this.held!==null||this.addInvalid)&&this.setPending(!0)}disconnectedCallback(){super.disconnectedCallback(),this.setPending(!1)}setPending(e){e!==this.pending&&(this.pending=e,S(this,`ls-field-pending`,{pending:e}))}emit(e){this.lastEmitted=e,S(this,`ls-field-change`,{value:e})}onBlur(){S(this,`ls-field-blur`,void 0)}show(e){return typeof e==`number`?ad(e/this.scale,this.lang):``}read(e){let t=id(e,this.lang);return typeof t==`number`?Number((t*this.scale).toFixed(9)):t}onNumberInput(e){let t=e.target.value,n=this.read(t);n===`invalid`?(this.held=t,this.setPending(!0)):(this.held=null,this.setPending(!1),this.emit(n))}onTimeInput(e){let t=e.target.value,n=od(t,this.lang);n===`invalid`?(this.held=t,this.setPending(!0)):(this.held=null,this.setPending(!1),this.emit(n))}onTextInput(e){let t=e.target.value;this.emit(t===``?null:t)}list(){return Array.isArray(this.value)?this.value:Array.isArray(this.shownDefault)?this.shownDefault:[]}removeAt(e){this.emit(this.list().filter((t,n)=>n!==e))}commitAdd(){let e=this.addText.trim();if(e===``){this.addInvalid=!1,this.setPending(!1);return}let t=e;if(this.control===`number`){let n=this.read(e);if(n===`invalid`||n===null){this.addInvalid=!0,this.setPending(!0);return}t=n}this.addText=``,this.addInvalid=!1,this.setPending(!1),this.emit([...this.list(),t])}onAddInput(e){this.addText=e.target.value,this.addInvalid&&(this.addInvalid=!1,this.setPending(!1))}onAddKey(e){e.key===`Enter`&&(e.preventDefault(),this.commitAdd())}onChoiceChange(e){let t=e.target.value;this.emit(t===``?null:this.choices.find(e=>String(e.value)===t)?.value??t)}onCheck(e,t){let n=this.list().map(String),r=t?[...n.filter(t=>t!==e),e]:n.filter(t=>t!==e),i=this.choices.map(e=>String(e.value));r.sort((e,t)=>i.indexOf(e)-i.indexOf(t)),this.emit(r)}get localError(){return this.held===null&&!this.addInvalid?``:this.t(this.control===`time`?`admin.field.not_a_time`:`admin.field.not_a_number`)}aria(e){return e===``?{invalid:y,described:y}:{invalid:`true`,described:`${this.uid}-error`}}defaultNote(){return this.isDefault?_`<span class="ls-secondary">${this.t(`admin.field.default`)}</span>`:y}unitNote(){return this.unit===``?y:_`<span class="ls-secondary"><bdi>${this.unit}</bdi></span>`}renderSingleNumberOrText(e){let t=this.aria(e),n=this.control===`number`,r=this.control===`time`,i=this.held??(this.value===null||this.value===void 0?n?this.show(this.shownDefault):typeof this.shownDefault==`string`?r?sd(this.shownDefault,this.lang):this.shownDefault:``:n?this.show(this.value):r?sd(this.value,this.lang):String(this.value));return _`<div class="ls-row">
      <input
        id=${this.uid}
        type="text"
        class="ls-grow"
        dir=${n||r?`ltr`:y}
        inputmode=${n?`decimal`:r?`numeric`:y}
        .value=${i}
        ?disabled=${this.disabled}
        aria-invalid=${t.invalid}
        aria-describedby=${t.described}
        @input=${n?this.onNumberInput:r?this.onTimeInput:this.onTextInput}
        @blur=${this.onBlur}
      />
      ${this.unitNote()}${this.defaultNote()}
    </div>`}renderChips(e){let t=this.aria(e),n=this.control===`number`;return _`<div class="ls-chips">
        ${this.list().map((e,t)=>{let r=n?this.show(e):String(e);return _`<span class="ls-chip"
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
          dir=${n?`ltr`:y}
          inputmode=${n?`decimal`:y}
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
      </div>`}currentChoice(){return this.value!==null&&this.value!==void 0?String(this.value):typeof this.shownDefault==`string`||typeof this.shownDefault==`number`?String(this.shownDefault):``}updated(){if(this.control!==`choice`||this.multiple)return;let e=this.shadowRoot?.querySelector(`select`);e!=null&&(e.value=this.currentChoice())}renderChoice(e){let t=this.aria(e);if(this.multiple){let e=new Set(this.list().map(String));return _`<div role="group" aria-labelledby="${this.uid}-label" aria-describedby=${t.described}>
        ${this.choices.map(t=>_`<label class="ls-check"
              ><input
                type="checkbox"
                .checked=${e.has(String(t.value))}
                ?disabled=${this.disabled}
                @change=${e=>this.onCheck(String(t.value),e.target.checked)}
                @blur=${this.onBlur}
              />${t.label}</label
            >`)}
      </div>`}let n=this.currentChoice();return _`<div class="ls-row">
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
        ${this.choices.map(e=>_`<option value=${String(e.value)} ?selected=${String(e.value)===n}>${e.label}</option>`)}
      </select>
      ${this.defaultNote()}
    </div>`}renderToggle(e){let t=this.aria(e),n=(this.value===null||this.value===void 0?this.shownDefault:this.value)===!0;return _`<label class="ls-switch-row">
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
    </label>`}renderLabel(){return this.control===`toggle`?y:this.control===`choice`&&this.multiple?_`<span id="${this.uid}-label" class="ls-field-label">${this.label}</span>`:_`<label id="${this.uid}-label" class="ls-field-label" for=${this.uid}>${this.label}</label>`}render(){let e=this.localError||this.error,t;return t=this.control===`toggle`?this.renderToggle(e):this.control===`choice`?this.renderChoice(e):this.multiple?this.renderChips(e):this.renderSingleNumberOrText(e),_`<div class="ls-field">
      ${this.renderLabel()} ${t}
      ${e===``?y:_`<div id="${this.uid}-error" class="ls-error" role="alert">
              <span aria-hidden="true">⚠</span><span>${e}</span>
            </div>`}
    </div>`}}),C(`ls-admin-load-action`,class extends b{static{this.properties={env:{attribute:!1},suggestion:{attribute:!1}}}static{this.styles=[...E,o`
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
    `]}get action(){let e=this.env.item.action;return typeof e==`object`&&e?e:{}}get kinds(){let e=this.action.kind;return this.suggestion?.kinds??(e===void 0?[]:[e])}emit(e){S(this,`ls-piece-update`,{key:`action`,value:e})}onKind(e){let t=e.target.value;t!==``&&this.emit({kind:t})}onValue(e,t){this.emit({kind:e,value:t})}renderValue(e){let{t,lang:n}=this.env,r=this.suggestion?.values[e]??{},i=t(`admin.settings.action_value`),a=this.action.kind===e?this.action.value:void 0;if(Array.isArray(r.options)||this.suggestion?.values[e]===void 0&&typeof a==`string`){let t=r.options??[];return _`<div class="ls-field">
        <label class="ls-field-label" for="value">${i}</label>
        <input
          id="value"
          class="ls-value"
          type="text"
          list=${t.length>0?`options`:y}
          dir="ltr"
          .value=${typeof a==`string`?a:``}
          @input=${t=>{let n=t.target.value;n===``?this.emit({kind:e}):this.onValue(e,n)}}
        />
        ${t.length>0?_`<datalist id="options">${t.map(e=>_`<option value=${e}></option>`)}</datalist>`:y}
      </div>`}return _`<ls-admin-field
      control="number"
      .label=${i}
      .value=${typeof a==`number`?a:null}
      .step=${r.step===void 0?``:String(r.step)}
      .t=${t}
      .lang=${n}
      .resetKey=${this.env.resetKey}
      @ls-field-pending=${e=>{e.stopPropagation(),S(this,`ls-item-pending`,{id:this.env.id,key:`action`,pending:e.detail.pending})}}
      @ls-field-change=${t=>{t.stopPropagation();let n=t.detail.value;n==null?this.emit({kind:e}):this.onValue(e,n)}}
    ></ls-admin-field>`}render(){if(this.env===void 0)return y;let e=this.kinds;if(e.length===1&&e[0]===`turn_off`)return y;let{t}=this.env,n=this.action.kind,r=n!==void 0&&n!==`turn_off`;return _`${e.length>1?_`<div class="ls-field">
            <label class="ls-field-label" for="kind">${t(`admin.field.load.action`)}</label>
            <select id="kind" class="ls-kind" .value=${n??``} @change=${this.onKind}>
              ${n===void 0?_`<option value="" selected>${t(`admin.field.none`)}</option>`:y}
              ${e.map(e=>_`<option value=${e} ?selected=${e===n}>${t(`admin.field.choice.shed_action.${e}`)}</option>`)}
            </select>
          </div>`:y}${r?this.renderValue(n):y}`}});var ld=z.load,U=e=>`admin.field.load.${e}`,W=e=>ld[e]??{},ud=z.load_defaults_by_domain,dd=e=>(t,n)=>{let r=n.entity_id,i=typeof r==`string`?r.split(`.`)[0]:void 0;return i===void 0?void 0:ud[i]?.[e]},fd=e=>({key:e,control:`number`,topic:`advanced`,advanced:!0,label:U(e),...V(W(e)),default:dd(e),clearable:!1}),pd={topic:`action`,key:`action`,errorKeys:[`action`],visible:e=>{let t=e.suggestion?.kinds;return t===void 0||t.length!==1||t[0]!==`turn_off`},render:(e,t)=>_`<ls-admin-load-action
      .env=${e}
      .suggestion=${e.suggestion}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-load-action>`},md={type:`load`,topics:[`target`,`action`,`power`,`advanced`],fields:[{key:`name`,control:`text`,topic:`target`,label:U(`name`),clearable:!1},{key:`entity_id`,control:`sensor`,topic:`target`,label:U(`entity_id`),filter:H(W(`entity_id`))},{key:`tier_id`,control:`choice`,topic:`target`,label:U(`tier_id`),choices:`tiers`},{key:`order`,control:`number`,topic:`target`,label:U(`order`),...V(W(`order`))},{key:`power_entity`,control:`sensor`,topic:`power`,label:U(`power_entity`),filter:H(W(`power_entity`))},{key:`current_entity`,control:`sensor`,topic:`power`,label:U(`current_entity`),filter:H(W(`current_entity`))},{key:`rated_w`,control:`number`,topic:`power`,label:U(`rated_w`),...V(W(`rated_w`))},fd(`surge_factor`),fd(`min_on_s`),fd(`min_off_s`),{key:`related_entities`,control:`sensor`,multiple:!0,topic:`advanced`,advanced:!0,label:U(`related_entities`),default:W(`related_entities`).default},{key:`override_allowed`,control:`toggle`,topic:`advanced`,advanced:!0,label:U(`override_allowed`),default:W(`override_allowed`).default}],special:[pd]},hd=z.options,gd=e=>`admin.field.options.${e}`,_d=e=>hd[e]??{},ef=(e,t,n={})=>({key:e,control:`number`,topic:t,label:gd(e),...V(_d(e)),...n}),tf=e=>({key:e,control:`number`,multiple:!0,topic:`general`,label:gd(e),unit:`min`,...V({default:_d(e).default})}),nf={type:`options`,topics:[`general`,`house_load`,`advanced`],fields:[ef(`margin_w`,`general`),ef(`nominal_v`,`general`,{default:e=>e.nominal_v_default}),ef(`battery_floor_pct`,`general`,{visible:e=>e.has_battery}),{key:`notify_targets`,control:`sensor`,multiple:!0,topic:`general`,label:gd(`notify_targets`),filter:H(_d(`notify_targets`)),default:_d(`notify_targets`).default},tf(`override_durations_min`),tf(`pause_durations_min`),{key:`house_load.mode`,control:`choice`,topic:`house_load`,label:gd(`house_load.mode`),choices:au(`house_load_mode`,z.options[`house_load.mode`].choices),default:z.options[`house_load.mode`].default,errorKeys:[`house_load`]},{key:`house_load.entity_id`,control:`sensor`,topic:`house_load`,label:gd(`house_load.entity_id`),filter:H(_d(`house_load.entity_id`)),visible:(e,t)=>I(t,`house_load.mode`)===`measured`,errorKeys:[`house_load.entity_id`,`house_load`]},ef(`restore_gap_s`,`advanced`,{advanced:!0}),ef(`settle_s`,`advanced`,{advanced:!0}),ef(`slow_sensor_warn_s`,`advanced`,{advanced:!0}),ef(`notify_rate_limit_s`,`advanced`,{advanced:!0})]};function G(e){return{stored:e.stored,working:{options:e.working.options,sources:{...e.working.sources},input_groups:{...e.working.input_groups},tiers:{...e.working.tiers},loads:{...e.working.loads}},added:{...e.added},removed:new Set(e.removed),removalSets:{...e.removalSets},addedWith:{...e.addedWith}}}function rf(e,t){let n=N(e,t);n!==void 0&&delete e.working[n][t],delete e.added[t],delete e.addedWith[t]}function af(e,t,n){if(n!==void 0){let[r,i]=t.split(`.`,2);if(i===void 0||r===void 0)return{...e,[t]:structuredClone(n)};let a=e[r],o=typeof a==`object`&&a&&!Array.isArray(a)?a:{};return{...e,[r]:{...o,[i]:structuredClone(n)}}}return L(e,t,null)}var of={tiers:`allowed_sources`,input_groups:`members`};function sf(e,t){let n={};for(let r of[`tiers`,`input_groups`]){let i=of[r];for(let[a,o]of Object.entries(e.working[r])){let s=Array.isArray(o[i])?o[i]:[],c=s.indexOf(t);c<0||(n[a]={key:i,index:c},e.working[r][a]={...o,[i]:s.filter(e=>e!==t)})}}return n}function cf(e,t,n){for(let r of n.items){if(r.op!==`add`||!(r.id in e.added))continue;let n=N(e,r.id);if(n===void 0)continue;let i=K(r.data).filter(e=>e!==t);K(e.working[n][r.id]).every(e=>e===t||i.includes(e))&&rf(e,r.id)}for(let[t,r]of Object.entries(n.keys)){let n=N(e,t);if(n===void 0)continue;let i=e.working[n][t];for(let[e,{before:t,after:n}]of Object.entries(r))F(I(i,e),n)&&(i=af(i,e,t));e.working[n][t]=i}}function lf(e,t){let n=e.addedWith[t];n!==void 0&&cf(e,t,n);for(let n of Object.keys(sf(e,t))){let t=e.working.input_groups[n];t!==void 0&&n in e.added&&new Set(K(t)).size<2&&rf(e,n)}rf(e,t)}function uf(e,t){let n=e;for(let[e,r]of Object.entries(t.set))n=L(n,e,r);for(let e of t.unset)n=L(n,e,null);return n}var K=e=>Array.isArray(e?.members)?e.members.map(String):[],df=e=>typeof e?.level==`number`?e.level:0;function ff(e,t){let n=G(e),r=R(),i=Object.values(e.working.tiers).map(df);return n.working.tiers[r]={name:``,level:i.length===0?1:Math.max(...i)+1,allowed_sources:[...t.tier_default_sources]},n.added[r]=`tier`,[n,r]}function pf(e,t){let n=G(e),r=R();return n.working.loads[r]={entity_id:``,tier_id:t,name:``},n.added[r]=`load`,[n,r]}var mf=(e,t)=>[...Object.keys(t.set),...t.unset].filter(t=>e!==`input_groups`||t!==`members`);function hf(e,t){for(let n of t.items){if(n.op!==`update`)continue;if(e.removed.has(n.id))return n.id;let t=N(e,n.id),r=t===void 0?void 0:e.stored[t][n.id];if(t===void 0||r===void 0)continue;let i=e.working[t][n.id];if(mf(t,n).some(e=>!F(I(i,e),I(r,e))))return n.id}}function gf(e,t,n){if(hf(e,n)!==void 0)return e;let r=G(e);if(r.working.sources[t]=structuredClone(n.data),r.added[t]=`source`,n.items.length===0)return r;let i={items:structuredClone(n.items),keys:{}};for(let e of n.items){if(e.op===`add`){let[,t]=gc.find(([t])=>t===e.type);r.working[t][e.id]=structuredClone(e.data),r.added[e.id]=e.type;continue}let n=N(r,e.id);if(e.op===`remove`||n===void 0)continue;let a=r.working[n][e.id],o=mf(n,e),s=uf(a,{op:`update`,id:e.id,set:Object.fromEntries(Object.entries(e.set).filter(([e])=>o.includes(e))),unset:e.unset.filter(e=>o.includes(e))});n===`input_groups`&&`members`in e.set&&!K(s).includes(t)&&(s={...s,members:[...K(s),t]}),r.working[n][e.id]=s;let c=i.keys[e.id]??={};for(let e of o){let t=c[e],n={},r=t===void 0?I(a,e):t.before,i=I(s,e);r!==void 0&&(n.before=structuredClone(r)),i!==void 0&&(n.after=structuredClone(i)),c[e]=n}}return r.addedWith[t]=i,r}function _f(e,t,n){let r=G(e);return r.working.input_groups[t]=structuredClone(n),r.added[t]=`input_group`,r}function ep(e,t,n){let r=e.working.input_groups[t];if(r===void 0)return e;let i=G(e);return i.working.input_groups[t]={...r,members:n(K(r))},i}function tp(e,t,n){return ep(e,t,e=>e.includes(n)?e:[...e,n])}function np(e,t,n){return ep(e,t,e=>e.filter(e=>e!==n))}function rp(e,t,n,r,i,a){return _f(e,t,{name:a,members:[n,r],mode:`manual`,input_present:i})}function ip(e,t){let n=t=>t.filter(([t])=>!e.removed.has(t)),r=n(Object.entries(e.working.tiers)).filter(([,e])=>Array.isArray(e.allowed_sources)&&e.allowed_sources.includes(t)).map(([e])=>e),i=n(Object.entries(e.working.input_groups)).filter(([,e])=>K(e).includes(t)),a=i.filter(([,e])=>new Set(K(e).filter(e=>e!==t)).size<2).map(([e])=>e);return{tiers:r,groups:i.map(([e])=>e),dissolving:a}}var ap=e=>typeof e?.order==`number`?e.order:0;function op(e,t,n,r){let i=G(e),a={...e.working.loads[t]??{}};if(r.isNew){a={...a,...structuredClone(n.defaults)},n.power_entity!==null&&(a.power_entity=n.power_entity),a.related_entities=[...n.related_entities];let r=a.tier_id,i=Object.entries(e.working.loads).filter(([n,i])=>n!==t&&n in e.added&&i.tier_id===r),o=i.length===0?0:Math.max(...i.map(([,e])=>ap(e)))+1;a.order=Math.max(n.next_order??1,o)}else a=L(a,`power_entity`,n.power_entity),a=L(a,`current_entity`,null),a=L(a,`related_entities`,[...n.related_entities]);let o=!1,s=a.action,c=typeof s==`object`&&s?s.kind:void 0;return c===void 0?n.default_action!==null&&(a.action={...n.default_action}):typeof c==`string`&&n.kinds.includes(c)||(o=!0,n.default_action===null?delete a.action:a.action={...n.default_action}),i.working.loads[t]=a,{draft:i,actionReset:o}}function sp(e,t){let n=G(e),r=t.map(t=>df(e.working.tiers[t])).sort((e,t)=>e-t);return t.forEach((t,i)=>{let a=e.working.tiers[t];a!==void 0&&(n.working.tiers[t]={...a,level:r[i]})}),n}function cp(e,t,n){let r=Object.entries(e.working.tiers).filter(([t])=>!e.removed.has(t)).sort(([,e],[,t])=>df(e)-df(t)).map(([e])=>e),i=r.indexOf(t),a=i+n;if(i<0||a<0||a>=r.length)return e;let o=[...r];return[o[i],o[a]]=[o[a],o[i]],sp(e,o)}function lp(e,t){return Object.entries(e.working.loads).filter(([n,r])=>r.tier_id===t&&!e.removed.has(n)).map(([e])=>e)}var up=e=>typeof e==`object`&&`removeGroups`in e;function dp(e,t,n){let r=G(e),i={moved:{},removed:[t]};if(t in e.working.tiers&&n!==void 0&&!up(n))for(let a of lp(e,t)){let t=e.working.loads[a];n===`remove-loads`?i.removed.push(a):(i.moved[a]=String(t.tier_id),r.working.loads[a]={...t,tier_id:n.moveTo})}if(t in e.working.sources){let a=up(n)?n.removeGroups:[];if(t in e.added)lf(r,t);else{let e=sf(r,t);Object.keys(e).length>0&&(i.pulled=e)}for(let e of a)e in r.working.input_groups&&!i.removed.includes(e)&&i.removed.push(e)}for(let e of i.removed)e in r.added?rf(r,e):N(r,e)!==void 0&&r.removed.add(e);return r.removalSets[t]=i,r}function fp(e,t){let n=e.removalSets[t];if(n===void 0||!e.removed.has(t))return e;let r=G(e);for(let e of n.removed)r.removed.delete(e);for(let[e,t]of Object.entries(n.moved)){let n=r.working.loads[e];n!==void 0&&(r.working.loads[e]={...n,tier_id:t})}for(let[e,{key:i,index:a}]of Object.entries(n.pulled??{})){let n=N(r,e),o=n===void 0?void 0:r.working[n][e];if(n===void 0||o===void 0)continue;let s=Array.isArray(o[i])?[...o[i]]:[];s.includes(t)||(s.splice(Math.min(a,s.length),0,t),r.working[n][e]={...o,[i]:s})}return delete r.removalSets[t],r}function pp(e,t){let n=G(e),r=N(e,t);return r===void 0||(r===`sources`&&t in e.added?lf(n,t):t in e.added?rf(n,t):t in e.stored[r]&&(n.working[r][t]=structuredClone(e.stored[r][t]))),n}function mp(e){return _c(e.stored)}function hp(e){return JSON.stringify({v:2,base_revision:e.stored.revision,working:e.working,added:e.added,removed:[...e.removed],removalSets:e.removalSets,addedWith:e.addedWith})}var q=e=>typeof e==`object`&&!!e&&!Array.isArray(e);function gp(e,t){if(t===null)return null;let n;try{n=JSON.parse(t)}catch{return null}if(!q(n)||n.v!==2)return null;let r=n.working;return typeof n.base_revision!=`string`||!q(r)||!q(r.options)||!q(r.sources)||!q(r.input_groups)||!q(r.tiers)||!q(r.loads)||!q(n.added)||!Array.isArray(n.removed)||!q(n.removalSets)||!q(n.addedWith)?null:n.base_revision===e.revision?{draft:{stored:e,working:r,added:n.added,removed:new Set(n.removed),removalSets:n.removalSets,addedWith:n.addedWith}}:{stale:!0}}var _p=`none`,em=[`sensor`,`binary_sensor`],tm=[`grid`,`generator`];C(`ls-admin-shared-input`,class extends b{static{this.properties={env:{attribute:!1},forming:{state:!0},leaving:{state:!0},busy:{state:!0},failed:{state:!0}}}static{this.styles=[...E,o`
      :host {
        display: block;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      select,
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      button {
        cursor: pointer;
      }
      select:focus-visible,
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-block {
        margin-block-start: 8px;
      }
      .ls-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-block-start: 8px;
      }
      .ls-status,
      .ls-error {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      .ls-error {
        color: var(--ls-error);
      }
    `]}constructor(){super(),this.seq=0,this.forming=null,this.leaving=!1,this.busy=!1,this.failed=!1}willUpdate(e){e.has(`env`)&&this.env!==void 0&&this.lastReset!==this.env.resetKey&&(this.lastReset=this.env.resetKey,this.cancel())}cancel(){this.seq++,this.forming=null,this.leaving=!1,this.busy=!1,this.failed=!1}get live(){return Object.entries(this.env.draft.working.input_groups).filter(([e])=>!this.env.draft.removed.has(e))}get own(){return this.live.find(([,e])=>_l(e).includes(this.env.id))?.[0]}options(){let{env:e}=this,t=[{value:_p,label:e.t(`admin.settings.shared.none`)}],n=this.own,r=e.draft.working.sources,i=e=>e.map(e=>B(gl(e,r[e]))).join(`, `);if(n!==void 0){let r=_l(e.draft.working.input_groups[n]).filter(t=>t!==e.id);return t.push({value:`join:${n}`,label:e.t(`admin.settings.shared.form`,{name:i(r)})}),t}for(let[n,r]of this.live)t.push({value:`join:${n}`,label:e.t(`admin.settings.shared.join`,{name:B(gl(n,r))})});let a=new Set(this.live.flatMap(([,e])=>_l(e)));for(let[n,i]of Object.entries(r))n===e.id||e.draft.removed.has(n)||a.has(n)||tm.includes(String(i.kind))&&t.push({value:`form:${n}`,label:e.t(`admin.settings.shared.form`,{name:B(gl(n,i))})});return t}commit(e){S(this,`ls-draft-edit`,{draft:e})}onSelect(e){let t=e.target.value,{env:n}=this;this.cancel();let r=this.own;if(t===_p){if(r===void 0)return;let e=_l(n.draft.working.input_groups[r]).filter(e=>e!==n.id);if(new Set(e).size<2){this.leaving=!0,this.updateComplete.then(()=>this.renderRoot.querySelector(`button[data-action=remove-group]`)?.focus());return}return this.commit(np(n.draft,r,n.id))}t.startsWith(`join:`)?r===void 0&&this.commit(tp(n.draft,t.slice(5),n.id)):t.startsWith(`form:`)&&(this.forming=t.slice(5))}onRemoveGroup(){let e=this.own;this.cancel(),e!==void 0&&this.commit(dp(this.env.draft,e))}keepGroup(){this.cancel(),this.updateComplete.then(()=>this.renderRoot.querySelector(`select`)?.focus())}eligible(e){let{draft:t,id:n}=this.env,r=new Set(this.live.flatMap(([,e])=>_l(e)));return e in t.working.sources&&!t.removed.has(e)&&!t.removed.has(n)&&!r.has(e)&&!r.has(n)}async onInput(e){e.stopPropagation();let t=++this.seq;this.busy=!1,this.failed=!1;let n=e.detail.value,{env:r}=this,i=this.forming;if(i===null||typeof n!=`string`||n===``||r.entryId===void 0)return;let a=[i,r.id].map(e=>({id:e,kind:r.draft.working.sources[e]?.kind})).filter(e=>tm.includes(String(e.kind)));this.busy=!0;try{let e=await fc(r.hass,r.entryId,{members:a,input_entity:n});if(t!==this.seq)return;if(this.busy=!1,e.input_present===null){this.failed=!0;return}if(!this.eligible(i)){this.forming=null;return}let o=this.env.draft.working.sources,s=`${gl(i,o[i])} / ${gl(r.id,o[r.id])}`;this.forming=null,this.commit(rp(this.env.draft,R(),i,r.id,e.input_present,s))}catch{if(t!==this.seq)return;this.busy=!1,this.failed=!0}}get value(){let e=this.own;return this.forming===null?e===void 0?_p:`join:${e}`:`form:${this.forming}`}updated(){let e=this.renderRoot.querySelector(`select`);e!==null&&(e.value=this.value)}render(){let{env:e}=this;if(e===void 0)return y;let t=this.value,n=this.options();return _`<label>
        <span>${e.t(`admin.field.source.group`)}</span>
        <select data-field="shared" @change=${this.onSelect}>
          ${n.map(e=>_`<option value=${e.value} ?selected=${e.value===t}>${e.label}</option>`)}
        </select>
      </label>
      ${this.forming===null?y:_`<ls-admin-entity-picker
              class="ls-block"
              .hass=${e.hass}
              .filter=${{domains:em}}
              .usedBy=${e.usedBy??{}}
              .value=${null}
              .label=${e.t(`admin.settings.input_sensor`)}
              .error=${``}
              .t=${e.t}
              .lang=${e.lang}
              @ls-field-change=${this.onInput}
            ></ls-admin-entity-picker>`}
      ${this.busy?_`<div class="ls-status" role="status">${e.t(`admin.settings.working`)}</div>`:y}
      ${this.failed?_`<div class="ls-error" role="alert">${k(e.t,`infer_failed`)}</div>`:y}
      ${this.leaving?_`<div class="ls-block" role="alert">
              <p>${e.t(`admin.settings.group_must_go`)}</p>
              <div class="ls-actions">
                <button type="button" data-action="remove-group" @click=${this.onRemoveGroup}>
                  ${e.t(`admin.settings.remove_group`)}
                </button>
                <button type="button" data-action="keep-group" @click=${this.keepGroup}>
                  ${e.t(`admin.action.cancel`)}
                </button>
              </div>
            </div>`:y}`}}),C(`ls-admin-roles`,class extends b{static{this.properties={roles:{attribute:!1},reversible:{attribute:!1},hass:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[...E,o`
      :host {
        display: block;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 12px;
        min-block-size: 48px;
        padding-block: 4px;
        border-block-end: 1px solid var(--ls-divider);
      }
      li:last-child {
        border-block-end: none;
      }
      .ls-sensor {
        flex: 1 1 14em;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-role {
        display: block;
        color: var(--ls-secondary-text, var(--ls-text));
      }
      .ls-reading {
        overflow-wrap: anywhere;
      }
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      button[aria-pressed="true"] {
        border-color: var(--ls-accent);
        border-width: 2px;
        font-weight: 600;
      }
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.roles=[],this.reversible=[],this.t=e=>e,this.lang=`en`}roleText(e){let t=`admin.settings.role.${e}`,n=this.t(t);return n===t?e:n}render(){return this.roles.length===0?y:_`<ul>
      ${this.roles.map(e=>{let t=e.sign===-1;return _`<li>
          <span class="ls-sensor">
            <bdi>${e.entity_id}</bdi>
            <span class="ls-role">${this.roleText(e.role)}</span>
          </span>
          ${e.text===``?y:_`<span class="ls-reading"><bdi>${e.text}</bdi></span>`}
          ${this.reversible.includes(e.entity_id)?_`<button
                  type="button"
                  data-action="reverse"
                  data-entity=${e.entity_id}
                  aria-label=${`${this.t(`admin.settings.reverse_direction`)}: ${e.entity_id}`}
                  aria-pressed=${t?`true`:`false`}
                  @click=${()=>S(this,`ls-reverse`,{entity_id:e.entity_id,sign:t?1:-1})}
                >
                  ${this.t(`admin.settings.reverse_direction`)}
                </button>`:y}
        </li>`})}
    </ul>`}});var nm=[`flow`,`evidence`,`voltage`,`battery`,`solar_entities`],rm=[`flow`,`battery_power`],im=z.source.sensors??{},am=e=>typeof e==`object`&&!!e&&!Array.isArray(e),om=(e,t)=>e.length===t.length&&e.every(e=>t.includes(e));C(`ls-admin-source-sensors`,class extends b{static{this.properties={env:{attribute:!1},chosen:{state:!0},answer:{state:!0},errors:{state:!0},errorSensor:{state:!0},failed:{state:!0},busy:{state:!0},stateMap:{state:!0}}}static{this.styles=[...E,o`
      :host {
        display: block;
      }
      .ls-stale,
      .ls-actions,
      .ls-notes {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding-block: 4px;
      }
      .ls-notes {
        flex-direction: column;
        align-items: stretch;
      }
      .ls-notes p {
        margin: 0;
      }
      .ls-error {
        color: var(--ls-error);
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 16px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      button:disabled {
        cursor: default;
        opacity: 0.6;
      }
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.applied=null,this.lastBase=``,this.seq=0,this.chosen=null,this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.busy=!1,this.stateMap={}}get base(){return this.env===void 0?[]:[...new Set(ta(this.env.item).map(e=>e.entity_id))]}get list(){return this.chosen??this.base}get stale(){return this.chosen!==null&&!om(this.chosen,this.applied??this.base)}clear(){this.chosen=null,this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.stateMap={},this.applied=null,this.busy=!1,this.seq++}willUpdate(e){if(!e.has(`env`)||this.env===void 0)return;if(this.lastReset!==this.env.resetKey){this.lastReset=this.env.resetKey,this.lastBase=this.base.join(`
`),this.clear();return}let t=this.base.join(`
`);if(t===this.lastBase)return;this.lastBase=t;let n=this.applied!==null&&om(this.applied,this.base)&&this.answer!==null,r=this.answer;this.clear(),n&&(this.answer=r)}group(){let{working:e}=this.env.draft;return Object.values(e.input_groups).find(e=>Array.isArray(e.members)&&e.members.includes(this.env.id))}async run(){let{env:e}=this;if(e.entryId===void 0)return;let t=this.group(),n=this.list,r={kind:String(e.item.kind),name:typeof e.item.name==`string`?e.item.name:``,entity_ids:n,source_id:e.id,current:e.item,...t===void 0?{}:{group:t},...Object.keys(this.stateMap).length===0?{}:{state_map:this.stateMap}},i=++this.seq;this.busy=!0,this.failed=!1;try{let t=await dc(e.hass,e.entryId,r);if(i!==this.seq)return;if(this.busy=!1,lc(t)){this.errors=Object.values(t.errors),this.errorSensor=t.sensor,this.answer=null;return}if(this.errors=[],this.errorSensor=null,this.answer=t,t.asks.length>0)return;this.applied=n,this.stage(t.data)}catch{if(i!==this.seq)return;this.busy=!1,this.failed=!0}}stage(e){for(let t of nm){let n=e[t],r=this.env.item[t];n==null?P(r)||S(this,`ls-piece-update`,{key:t,value:null}):F(n,r)||S(this,`ls-piece-update`,{key:t,value:n})}}onPick(e){e.stopPropagation(),this.seq++,this.busy=!1;let t=e.detail.value;this.chosen=Array.isArray(t)?t.map(String):[],this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.stateMap={}}onReverse(e){e.stopPropagation();let{entity_id:t,sign:n}=e.detail,r=this.env.item,i=r.flow,a=r.battery,o,s,c;if(am(i)&&i.entity_id===t)[o,s,c]=[`flow`,`sign`,[`entity_id`]];else if(am(a)&&a.power_entity===t)[o,s,c]=[`battery`,`power_sign`,[`soc_entity`,`voltage_entity`,`power_entity`]];else return;let l=r[o],u=this.env.draft.stored.sources[this.env.id]?.[o],d=am(u)&&c.every(e=>u[e]===l[e])?u:l,f={...l,[s]:n};n===1&&!(s in d)&&delete f[s],this.answer!==null&&(this.answer={...this.answer,roles:this.answer.roles.map(e=>e.entity_id===t?{...e,sign:n}:e)}),S(this,`ls-piece-update`,{key:o,value:f})}onStateMap(e){e.stopPropagation(),this.stateMap=e.detail.value??{},this.run()}noteText(e){let t=`admin.settings.note.${e}`,n=this.env.t(t);return n===t?void 0:n}render(){if(this.env===void 0)return y;let{t:e,lang:t,hass:n}=this.env,r=this.env.item.kind===`solar`?{domains:[`sensor`]}:H(im),i=this.answer,a=(i?.roles??[]).filter(e=>rm.includes(e.role)).map(e=>e.entity_id),o=[...i?.notes??[],...i?.warnings??[]].map(e=>this.noteText(e)).filter(e=>e!==void 0),s=i!==null&&i.asks.includes(`state_map`);return _`<ls-admin-entity-picker
        .hass=${n}
        .filter=${r}
        multiple
        .usedBy=${this.env.usedBy??{}}
        .value=${this.list}
        .label=${e(`admin.field.source.sensors`)}
        .error=${``}
        .t=${e}
        .lang=${t}
        @ls-field-change=${this.onPick}
      ></ls-admin-entity-picker>
      <ls-admin-live-value
        .hass=${n}
        .entities=${ta(this.env.item).map(({entity_id:e,sign:t})=>({entity_id:e,...t===void 0?{}:{sign:t}}))}
        .t=${e}
      ></ls-admin-live-value>
      ${this.stale?_`<div class="ls-stale">
              <span role="note">${e(`admin.settings.roles_stale`)}</span>
              <button type="button" data-action="work-out" ?disabled=${this.busy} @click=${()=>void this.run()}>
                ${e(`admin.settings.work_out_roles`)}
              </button>
            </div>`:y}
      ${this.errors.map(t=>_`<div class="ls-error" role="alert">
            ${k(e,t)}${this.errorSensor===null?y:_` <bdi>${this.errorSensor}</bdi>`}
          </div>`)}
      ${this.failed?_`<div class="ls-error" role="alert">${k(e,`infer_failed`)}</div>`:y}
      ${s?_`<ls-admin-state-map
              key="state_map"
              .label=${e(`admin.field.source.evidence:status.state_map`)}
              .states=${i.unmatched_states}
              .value=${this.stateMap}
              .choices=${this.env.ctx.status_values.map(t=>({value:t,label:e(`admin.field.choice.status_value.${t}`)}))}
              .t=${e}
              .lang=${t}
              @ls-piece-update=${this.onStateMap}
            ></ls-admin-state-map>`:y}
      ${i===null?y:_`<ls-admin-roles
              .roles=${i.roles}
              .reversible=${a}
              .hass=${n}
              .t=${e}
              .lang=${t}
              @ls-reverse=${this.onReverse}
            ></ls-admin-roles>`}
      ${o.length===0?y:_`<div class="ls-notes">${o.map(e=>_`<p role="note">${e}</p>`)}</div>`}`}});var sm=z.source,J=e=>`admin.field.source.${e}`,Y=e=>sm[e]??{},cm=e=>e.ctx.band_unit??``,lm=e=>typeof e==`object`&&!!e&&!Array.isArray(e),um=(e,t)=>lm(e[t]),dm=e=>(t,n)=>I(n,e)!==void 0,fm=[{value:1,label:`admin.field.choice.sign.normal`},{value:-1,label:`admin.field.choice.sign.reversed`}],X=(e,t,n={})=>({key:e,control:`number`,topic:t,label:J(e),...V(Y(e)),...n}),pm=e=>({...X(e,`generator`),unit:`min`,scale:60}),mm=(e,t)=>X(e,t,{unit:cm,visible:e=>e.has_battery}),hm=(e,t,n={})=>({key:e,control:`sensor`,topic:t,label:J(e),filter:H(Y(e)),...n}),Z={advanced:!0},gm=e=>Object.entries(e.draft.working.sources).filter(([t,n])=>t!==e.id&&!e.draft.removed.has(t)&&[`grid`,`generator`].includes(String(n.kind))).map(([e,t])=>({value:e,label:typeof t.name==`string`&&t.name!==``?t.name:e})),_m=e=>e.ctx.status_values.map(t=>({value:t,label:e.t(`admin.field.choice.status_value.${t}`)})),eh=e=>lm(e)?e:null,th=[`sensors`,`flow`,`evidence`,`voltage`,`battery`,`solar_entities`],nh=e=>({topic:`sensors`,key:`sensors`,errorKeys:th,refs:e,render:(e,t)=>_`<ls-admin-source-sensors
      .env=${e}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-source-sensors>`}),rh={topic:`shared`,key:`group`,errorKeys:[`group`],render:(e,t)=>_`<ls-admin-shared-input
      .env=${e}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-shared-input>`},ih=(e,t,n)=>({topic:`advanced`,key:e,errorKeys:n,advanced:!0,refs:[e],visible:e=>I(e.item,`evidence:${t}.entity_id`)!==void 0,render:(t,n)=>_`<ls-admin-state-map
      .key=${e}
      .label=${t.t(J(e))}
      .states=${[]}
      .value=${eh(I(t.item,e))}
      .choices=${_m(t)}
      .t=${t.t}
      .lang=${t.lang}
      @ls-piece-update=${e=>{e.stopPropagation(),n(e.detail.key,e.detail.value)}}
    ></ls-admin-state-map>`}),ah=ih(`evidence:status.state_map`,`status`,[`status`,`state_map`]),oh=ih(`evidence:hint.state_map`,`hint`,[`hint`]),sh={topic:`generator`,key:`generator.starting`,errorKeys:[`starting`,`generator.starting`],refs:[`generator.starting`],render:(e,t)=>{let n=I(e.item,`generator.starting`),r=lm(n)?n:{},i=typeof r.entity_id==`string`?r.entity_id:null;return _`<ls-admin-entity-picker
        .hass=${e.hass}
        .filter=${H(Y(`generator.starting`))}
        .usedBy=${{}}
        .value=${i}
        .label=${e.t(J(`generator.starting`))}
        .error=${``}
        .t=${e.t}
        .lang=${e.lang}
        @ls-field-change=${e=>{e.stopPropagation();let n=e.detail.value,{state_map:i,...a}=r;t(`generator.starting`,P(n)?null:{...a,entity_id:n,role:`status`})}}
      ></ls-admin-entity-picker>
      ${i===null?y:_`<ls-admin-state-map
              key="state_map"
              .label=${e.t(J(`generator.starting.state_map`))}
              .states=${[]}
              .value=${eh(r.state_map)}
              .choices=${_m(e)}
              .t=${e.t}
              .lang=${e.lang}
              @ls-piece-update=${e=>{e.stopPropagation();let{state_map:n,...i}=r;t(`generator.starting`,e.detail.value===null?i:{...i,state_map:e.detail.value})}}
            ></ls-admin-state-map>`}`}},ch={key:`name`,control:`text`,topic:`sensors`,label:J(`name`),clearable:!1},lh=()=>[X(`cap.max_current_a`,`limit`,{errorKeys:[`cap.max_current_a`,`max_current_a`,`cap`]}),X(`cap.max_power_w`,`limit`),X(`cap.target_pct`,`limit`),{key:`cap.profile`,control:`choice`,topic:`limit`,label:J(`cap.profile`),choices:au(`cap_profile`,[`strict`,`tolerant`]),default:Y(`cap.profile`).default},X(`cap.tolerant_over_pct`,`limit`,{visible:(e,t)=>I(t,`cap.profile`)===`tolerant`,errorKeys:[`cap.tolerant_over_pct`,`tolerant_over_pct`,`cap`]}),X(`cap.tolerant_duration_s`,`limit`,{visible:(e,t)=>I(t,`cap.profile`)===`tolerant`}),{key:`cap.inverter_enforced`,control:`toggle`,topic:`limit`,label:J(`cap.inverter_enforced`),default:Y(`cap.inverter_enforced`).default},hm(`cap.inverter_limit_entity`,`limit`)],uh=()=>[hm(`generator.output_entity`,`generator`,{errorKeys:[`generator.output_entity`,`output`,`generator`]}),{key:`generator.output_mode`,control:`choice`,topic:`generator`,label:J(`generator.output_mode`),choices:au(`output_mode`,[`hold`,`pulse`]),default:Y(`generator.output_mode`).default},pm(`generator.warmup_s`),mm(`generator.start_soc_below`,`generator`),X(`generator.start_load_above_w`,`generator`),hm(`generator.start_permission_entity`,`generator`),mm(`generator.stop_soc_above`,`generator`),X(`generator.stop_load_below_w`,`generator`),{key:`generator.stop_when_source_available`,control:`choice`,topic:`generator`,label:J(`generator.stop_when_source_available`),choices:gm},{key:`generator.quiet_start`,control:`time`,topic:`generator`,label:J(`generator.quiet_start`)},{key:`generator.quiet_end`,control:`time`,topic:`generator`,label:J(`generator.quiet_end`)},mm(`generator.quiet_start_soc_below`,`generator`),X(`generator.quiet_start_load_above_w`,`generator`),pm(`generator.min_run_s`),pm(`generator.max_run_s`),pm(`generator.cooldown_s`),pm(`generator.rest_s`),pm(`generator.fail_start_s`),pm(`generator.fail_stop_s`),{key:`generator.household_may_start`,control:`toggle`,topic:`generator`,label:J(`generator.household_may_start`),default:Y(`generator.household_may_start`).default}],dh=(e,t)=>({key:e,control:`choice`,topic:`advanced`,...Z,label:J(e),choices:fm,default:Y(e).default,...t===void 0?{}:{visible:t}}),fh=()=>{let e=(e,t)=>um(t,`flow`),t=e=>({...X(e,`advanced`,{...Z,visible:dm(e)}),errorKeys:[e,`line_live`,`evidence`]}),n=(e,t)=>X(e,`advanced`,{...Z,visible:(e,t)=>um(t,`voltage`),errorKeys:[e,...t]});return[X(`flow.threshold`,`advanced`,{...Z,visible:e}),dh(`flow.sign`,e),X(`flow.max_age_s`,`advanced`,{...Z,visible:e}),t(`evidence:line_live.threshold`),{key:`evidence:line_live.on_states`,control:`text`,multiple:!0,topic:`advanced`,...Z,label:J(`evidence:line_live.on_states`),default:Y(`evidence:line_live.on_states`).default,visible:dm(`evidence:line_live.on_states`),errorKeys:[`evidence:line_live.on_states`,`line_live`,`evidence`]},X(`evidence:line_live.max_age_s`,`advanced`,{...Z,visible:dm(`evidence:line_live.entity_id`),errorKeys:[`evidence:line_live.max_age_s`,`line_live`,`evidence`]}),hm(`evidence:hint.entity_id`,`advanced`,{...Z,errorKeys:[`evidence:hint.entity_id`]}),n(`voltage.nominal_v`,[]),n(`voltage.min_v`,[`voltage`]),n(`voltage.pf_estimate`,[])]},ph=()=>[dh(`battery.power_sign`,dm(`battery.power_entity`)),X(`battery.capacity_kwh`,`advanced`,Z),X(`battery.inverter_limit_w`,`advanced`,Z),hm(`battery.inverter_output_entity`,`advanced`,Z)],mh=e=>{if(e===`solar`)return{type:`source`,topics:[`sensors`],fields:[ch],special:[nh([`solar_entities`])]};if(e===`battery`)return{type:`source`,topics:[`sensors`,`advanced`],fields:[ch,...ph()],special:[nh([`battery`])]};let t=e===`generator`;return{type:`source`,topics:[`sensors`,`shared`,`limit`,...t?[`generator`]:[],`advanced`],fields:[ch,...lh(),...t?uh():[],...fh()],special:[nh([`flow`,`evidence`,`voltage`]),rh,...t?[sh]:[],ah,oh]}},hh={grid:mh(`grid`),generator:mh(`generator`),battery:mh(`battery`),solar:mh(`solar`)};C(`ls-admin-tier-preset`,class extends b{static{this.properties={env:{attribute:!1}}}static{this.styles=[...E,o`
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
    `]}get presets(){return this.env.ctx.presets}current(){let e=I(this.env.item,`shed_below`),t=I(this.env.item,`restore_above`);if(e==null&&t==null)return`none`;for(let[n,r]of Object.entries(this.presets))if(r[0]===e&&r[1]===t)return n;return`custom`}emitUpdate(e,t){S(this,`ls-piece-update`,{key:e,value:t})}onChange(e){let t=e.target.value;if(t===`custom`)return;let n=this.presets[t];this.emitUpdate(`shed_below`,n?.[0]??null),this.emitUpdate(`restore_above`,n?.[1]??null)}get lacksBattery(){let e=this.env.item.allowed_sources;return!(Array.isArray(e)&&e.includes(`battery`))}updated(){let e=this.shadowRoot?.querySelector(`select`);e&&this.env!==void 0&&(e.value=this.current())}render(){if(this.env===void 0)return y;let{t:e,ctx:t}=this.env,n=this.current(),r=[...Object.keys(this.presets),...n===`custom`?[`custom`]:[]],i=t.has_battery&&n!==`none`&&n!==`custom`&&this.lacksBattery;return _`<div class="ls-field">
      <label class="ls-field-label" for="preset">${e(`admin.field.tier.preset`)}</label>
      <select id="preset" @change=${this.onChange}>
        ${[`none`,...r].map(t=>_`<option value=${t}>${e(`admin.field.choice.tier_preset.${t}`)}</option>`)}
      </select>
      ${i?_`<div class="ls-hint" role="note">
              <span>${e(`admin.settings.allow_battery_hint`)}</span>
              <button
                type="button"
                @click=${()=>{let e=this.env.item.allowed_sources;this.emitUpdate(`allowed_sources`,[...Array.isArray(e)?e:[],`battery`])}}
              >
                ${e(`admin.settings.allow_battery`)}
              </button>
            </div>`:y}
    </div>`}});var gh=z.tier,Q=e=>`admin.field.tier.${e}`,_h=e=>gh[e]??{},eg=z.band_max,tg=e=>e.ctx.band_unit??``,ng={topic:`tier`,key:`preset`,errorKeys:[`preset`],visible:e=>e.ctx.has_battery&&e.ctx.band_unit===`%`,render:(e,t)=>_`<ls-admin-tier-preset
      .env=${e}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-tier-preset>`},rg=e=>({key:e,control:`number`,topic:`advanced`,advanced:!0,label:Q(e),...V(_h(e)),unit:tg,max:e=>eg[tg(e)]??0,visible:e=>e.has_battery}),ig={type:`tier`,topics:[`tier`,`advanced`],fields:[{key:`name`,control:`text`,topic:`tier`,label:Q(`name`)},{key:`level`,control:`number`,topic:`tier`,label:Q(`level`),...V(_h(`level`))},{key:`allowed_sources`,control:`choice`,multiple:!0,topic:`tier`,label:Q(`allowed_sources`),choices:`tier_sources`},rg(`shed_below`),rg(`restore_above`),{key:`band_applies_on`,control:`choice`,multiple:!0,topic:`advanced`,advanced:!0,label:Q(`band_applies_on`),choices:`tier_sources`,default:_h(`band_applies_on`).default,visible:e=>e.has_battery},{key:`permission_entity`,control:`sensor`,topic:`advanced`,advanced:!0,label:Q(`permission_entity`),filter:H(_h(`permission_entity`))},{key:`surplus_min_w`,control:`number`,topic:`advanced`,advanced:!0,label:Q(`surplus_min_w`),...V(_h(`surplus_min_w`)),visible:e=>e.has_solar},{key:`stale_policy`,control:`choice`,topic:`advanced`,advanced:!0,label:Q(`stale_policy`),choices:au(`stale_policy`,z.tier.stale_policy.choices),default:_h(`stale_policy`).default}],special:[ng]};function ag(e,t){return typeof e==`function`?e(t):e}function og(e,t,n){let r=e.default;return typeof r==`function`?r(t,n):r}function sg(e,t,n){return e.visible===void 0||e.visible(t,n)}function cg(e,t){if(e===`options`)return nf;if(e===`tier`)return ig;if(e===`load`)return md;if(e===`source`)return function(e){return hh[e]??hh.solar}(t.kind);if(e===`input_group`)return ed;throw Error(`no editor fields for ${e}`)}function lg(e,t,n){let r=cg(e,t),i=r.fields.filter(e=>sg(e,n,t)).map(e=>{let r={key:e.key},i=og(e,n,t);return i!==void 0&&(r.default=i),e.clearable!==void 0&&(r.clearable=e.clearable),r});e===`load`&&i.push({key:`action`});for(let e of(r.special??[]).flatMap(e=>e.refs??[]))i.push({key:e});let a=new Set;return al(e,i).filter(e=>!a.has(e.key)&&a.add(e.key))}C(`ls-admin-item-editor`,class extends b{static{this.properties={fields:{attribute:!1},env:{attribute:!1},errors:{attribute:!1},resetKey:{attribute:!1},disabled:{type:Boolean}}}static{this.styles=[...E,o`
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
    `]}constructor(){super(),this.errors={},this.disabled=!1}emitChange(e,t){S(this,`ls-item-change`,{id:this.env.id,key:e,value:t})}onFieldChange(e,t){t.stopPropagation();let{ctx:n,item:r}=this.env,i=t.detail.value;P(i)&&e.clearable===!1&&(i=og(e,n,r)??null),this.emitChange(e.key,i)}onFieldPending(e,t){t.stopPropagation(),S(this,`ls-item-pending`,{id:this.env.id,key:e.key,pending:t.detail.pending})}choicesOf(e){let{choices:t}=e,{ctx:n,draft:r,t:i}=this.env;if(t===void 0)return[];if(t===`tier_sources`)return n.tier_sources.map(e=>({value:e.id,label:e.name??e.id}));if(t===`tiers`){let e=e=>{let t=r.working.tiers[e]?.level;return typeof t==`number`?t:2**53-1};return Object.keys(r.working.tiers).filter(e=>!r.removed.has(e)).sort((t,n)=>e(t)-e(n)).map(e=>{let t=r.working.tiers[e]?.name;return{value:e,label:typeof t==`string`&&t!==``?t:e}})}return typeof t==`function`?ag(t,this.env)??[]:t.map(e=>({value:e.value,label:i(e.label)}))}renderField(e,t){let{ctx:n,item:r,t:i,lang:a}=this.env,o=I(r,e.key),s=o===void 0?null:o,c=i(e.label),l={onChange:t=>this.onFieldChange(e,t),onPending:t=>this.onFieldPending(e,t)};if(e.control===`sensor`)return _`<ls-admin-entity-picker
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
      ></ls-admin-entity-picker>`;let u=og(e,n,r);return _`<ls-admin-field
      .control=${e.control}
      ?multiple=${e.multiple===!0}
      .label=${c}
      .value=${s}
      .shownDefault=${u??null}
      ?isDefault=${P(s)&&u!==void 0}
      .unit=${ag(e.unit,this.env)??``}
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
    ></ls-admin-field>`}renderTopic(e,t,n){let{t:r}=this.env,i=fo(t,({entry:e})=>e.kind===`field`?`f:${e.field.key}`:`p:${e.piece.key}`,({entry:e,index:t})=>{let i=n.get(t),a=i===void 0?``:k(r,i);return e.kind===`field`?this.renderField(e.field,a):_`${e.piece.render(this.env,(e,t)=>this.emitChange(e,t))}${a===``?y:_`<div class="ls-error" role="alert">${a}</div>`}`}),a=r(`admin.settings.topic.${this.fields.type}.${e}`);return t.every(({entry:e})=>e.kind===`field`?e.field.advanced===!0:e.piece.advanced===!0)?_`<section data-topic=${e}>
      <details ?open=${t.some(({index:e})=>n.has(e))}>
        <summary>
          <span class="ls-topic-title">${a}</span>
          <span class="ls-secondary">${r(`admin.settings.advanced`)}</span>
        </summary>
        ${i}
      </details>
    </section>`:_`<section data-topic=${e}>
        <h3 class="ls-topic-title">${a}</h3>
        ${i}
      </section>`}render(){if(this.env===void 0||this.fields===void 0)return y;let{ctx:e,item:t,t:n}=this.env,r=[...this.fields.fields.map(e=>({kind:`field`,field:e})),...(this.fields.special??[]).map(e=>({kind:`piece`,piece:e}))],i=r.map(n=>n.kind===`field`?sg(n.field,e,t):n.piece.visible===void 0||n.piece.visible(this.env)),{byField:a,top:o}=fa(this.errors,r.map((e,t)=>({errorKeys:e.kind===`field`?da(e.field):e.piece.errorKeys,visible:i[t]??!1}))),s=this.fields.topics.map(e=>({topic:e,entries:r.map((e,t)=>({entry:e,index:t})).filter(({entry:t,index:n})=>i[n]===!0&&(t.kind===`field`?t.field.topic:t.piece.topic)===e)}));return _`${o.length===0?y:_`<ul class="ls-top-errors" role="alert">
            ${o.map(e=>_`<li>${k(n,e)}</li>`)}
          </ul>`}
    ${s.filter(e=>e.entries.length>0).map(e=>this.renderTopic(e.topic,e.entries,a))}`}}),C(`ls-admin-remove-prompt`,class extends b{static{this.properties={open:{type:Boolean},tierName:{type:String},loadNames:{attribute:!1},targets:{attribute:!1},t:{attribute:!1}}}static{this.styles=[...E,o`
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
    `]}constructor(){super(),this.open=!1,this.tierName=``,this.loadNames=[],this.targets=[],this.t=e=>e}updated(e){this.open&&e.has(`open`)&&this.renderRoot.querySelector(`[role=alertdialog]`)?.focus()}keydown(e){e.key===`Escape`&&(e.stopPropagation(),S(this,`ls-cancel`,void 0))}plan(e){S(this,`ls-remove-plan`,{plan:e})}moveLoads(){let e=this.renderRoot.querySelector(`select`)?.value??this.targets[0]?.id;e!==void 0&&e!==``&&this.plan({moveTo:e})}render(){if(!this.open)return y;let{t:e}=this;return _`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-remove-title"
      aria-describedby="ls-remove-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${w(`mdi:alert-circle-outline`)}
        <strong id="ls-remove-title" class="ls-grow"
          >${e(`admin.settings.remove_tier_title`,{name:this.tierName})}</strong
        >
      </div>
      <div id="ls-remove-body" class="ls-text">
        <bdi>${this.loadNames.join(`, `)}</bdi>
      </div>
      <div class="ls-row">
        ${this.targets.length===0?y:_`<button type="button" class="ls-primary" @click=${this.moveLoads}>
                  ${e(`admin.settings.move_loads_to`)}
                </button>
                <select aria-label=${e(`admin.settings.move_loads_to`)}>
                  ${this.targets.map(e=>_`<option value=${e.id}>${e.label}</option>`)}
                </select>`}
      </div>
      <div class="ls-row">
        <button type="button" @click=${()=>this.plan(`remove-loads`)}>${e(`admin.settings.remove_loads_too`)}</button>
        <button type="button" @click=${()=>S(this,`ls-cancel`,void 0)}>${e(`admin.action.cancel`)}</button>
      </div>
    </div>`}});var ug=`/config/integrations/integration/load_shedder`,dg={tier:`admin.settings.new_tier`,load:`admin.settings.new_load`,source:`admin.settings.new_source`,input_group:`admin.settings.new_group`},fg=e=>typeof e==`string`?e:``;function pg(e,t,n){let r={};for(let[n,i]of Object.entries(e.working.loads))n!==t&&!e.removed.has(n)&&fg(i.entity_id)!==``&&(r[fg(i.entity_id)]=fg(i.name)||fg(i.entity_id));if(!n)return r;for(let[n,i]of Object.entries(e.working.sources))if(!(n===t||e.removed.has(n)))for(let e of ta(i))r[e.entity_id]=fg(i.name)||n;return r}function mg(e,t,n){let r=pg(e.draft,t,t in e.draft.working.sources),i={ctx:e.ctx,draft:e.draft,item:n,id:t,hass:e.hass,t:e.t,lang:e.lang,usedBy:r,resetKey:e.resetKey,...e.entryId===void 0?{}:{entryId:e.entryId}},a=e.suggestions[t];return a!==void 0&&(i.suggestion=a),i}function hg(e,t,n,r){let i=cg(t,r);return t!==`load`||n in e.draft.stored.loads||!P(r.entity_id)?i:{...i,fields:i.fields.filter(e=>e.key===`entity_id`||e.key===`tier_id`),special:[]}}function gg(e,t,n=!1){return _`<span class="ls-badge ${n?`ls-problem`:``}">${w(e)}${t}</span>`}function _g(e,t,n){let{t:r}=e,i=e.menuFor===t;return _`<button
      type="button"
      class="ls-menu-trigger"
      aria-haspopup="true"
      aria-expanded=${i?`true`:`false`}
      aria-label=${r(`admin.settings.row_menu`)}
      @click=${()=>i?e.closeMenu(t):e.openMenu(t)}
    >
      ⋮
    </button>
    ${i?_`<div
            class="ls-menu"
            @keydown=${n=>{n.key===`Escape`&&(n.stopPropagation(),e.closeMenu(t))}}
          >
            <button type="button" data-action="remove" @click=${()=>e.onRemove(t)}>
              ${r(`admin.settings.remove`)}
            </button>
            <button type="button" data-action="revert" @click=${()=>e.onRevert(t)}>
              ${r(`admin.settings.revert`)}
            </button>
            ${n?y:_`<a data-action="open-in-ha" href=${ug} @click=${e.leave}
    >${e.t(`admin.settings.open_in_ha`)}</a
  >`}
          </div>`:y}`}function e_(e,t,n,r,i){let{t:a,draft:o}=e,s=n in o.added,c=o.removed.has(n),l=e.openRows.has(n)&&!c,u=Object.keys(e.errors[n]??{}).length,d=fg(r.name)||(t===`options`?a(`admin.settings.section.options`):fg(r.entity_id))||a(dg[t===`options`?`load`:t]);return _`<div class="ls-item ${c?`ls-removed`:``}" data-row=${n}>
    <div class="ls-row">
      <button
        type="button"
        class="ls-row-toggle"
        aria-expanded=${l?`true`:`false`}
        @click=${()=>e.toggle(n)}
      >
        <strong><bdi>${d}</bdi></strong>
        <span class="ls-secondary"><bdi>${na(t,r,e.ctx,a,e.lang)}</bdi></span>
      </button>
      ${i.has(n)&&!c?gg(`mdi:pencil`,a(`admin.settings.changed`)):y}
      ${u===0?y:gg(`mdi:alert-circle-outline`,a(u===1?`admin.settings.problem`:`admin.settings.problems`,{count:u}),!0)}
      ${c?gg(`mdi:close-circle`,a(`admin.settings.will_be_removed`)):y}
      ${c&&n in o.removalSets?_`<button type="button" data-action="undo" @click=${()=>e.onUndo(n)}>
              ${a(`admin.settings.undo`)}
            </button>`:y}
      ${t===`options`||c?y:_g(e,n,s)}
    </div>
    ${e.resetNotices.has(n)?_`<div class="ls-notice" role="status">${a(`admin.settings.action_reset`)}</div>`:y}
    ${e.failedRows.has(n)?_`<div class="ls-notice" role="status">${a(`admin.settings.suggest_failed`)}</div>`:y}
    ${l?_`<ls-admin-item-editor
            .fields=${hg(e,t,n,r)}
            .env=${mg(e,n,r)}
            .errors=${e.errors[n]??{}}
            .resetKey=${e.resetKey}
          ></ls-admin-item-editor>`:y}
  </div>`}var t_=[`grid`,`generator`,`battery`,`solar`],n_=[`switch`,`input_boolean`,`button`,`input_button`,`script`],r_=[`sensor`,`binary_sensor`],i_=`none`,a_=z.source.sensors??{},o_=(e,t)=>e.length===t.length&&e.every(e=>t.includes(e)),s_=e=>typeof e==`string`&&e!==``;function c_(e,t,n){let r=n?e.stored.input_groups:e.working.input_groups;return Object.entries(r).filter(([r,i])=>!n&&e.removed.has(r)?!1:Array.isArray(i.members)&&i.members.includes(t)).map(([e])=>e)}C(`ls-admin-source-add`,class extends b{static{this.properties={hass:{attribute:!1},entryId:{attribute:!1},draft:{attribute:!1},ctx:{attribute:!1},t:{attribute:!1},lang:{attribute:!1},kind:{state:!0},name:{state:!0},sensors:{state:!0},signs:{state:!0},breaker:{state:!0},sharedWith:{state:!0},canStart:{state:!0},outputEntity:{state:!0},mayStart:{state:!0},inputEntity:{state:!0},positionMap:{state:!0},stateMap:{state:!0},answer:{state:!0},errors:{state:!0},errorSensor:{state:!0},failed:{state:!0},busy:{state:!0},applied:{state:!0},conflict:{state:!0}}}static{this.styles=[...E,o`
      :host {
        display: block;
        padding: 8px;
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        margin-block-end: 8px;
      }
      fieldset {
        margin: 0 0 8px;
        padding: 0;
        border: none;
        min-inline-size: 0;
      }
      legend {
        padding: 0;
        font-weight: 600;
      }
      label.ls-choice {
        display: flex;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
        overflow-wrap: anywhere;
      }
      label.ls-choice input {
        inline-size: 24px;
        block-size: 24px;
        margin: 0;
      }
      .ls-select {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .ls-select .ls-legend {
        font-weight: 600;
      }
      .ls-block {
        margin-block-end: 8px;
      }
      .ls-actions,
      .ls-stale {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding-block: 4px;
      }
      .ls-notes p {
        margin: 0;
        padding-block: 2px;
      }
      .ls-error {
        color: var(--ls-error);
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 16px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      button:disabled {
        cursor: default;
        opacity: 0.6;
      }
      button:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.capacity=null,this.sourceId=R(),this.seq=0,this.asked=``,this.onName=e=>this.onField(e,e=>this.name=typeof e==`string`?e:``),this.onBreaker=e=>this.onField(e,e=>this.change(()=>this.breaker=typeof e==`number`?e:null)),this.onNameBlur=()=>{let e=this.answer!==null||this.errors.length>0;this.name!==this.asked&&e&&!this.stale&&this.sensors.length!==0&&this.run()},this.onCanStart=e=>this.onField(e,e=>this.change(()=>this.canStart=e===!0)),this.onMayStart=e=>this.onField(e,e=>this.change(()=>this.mayStart=e===!0)),this.t=e=>e,this.lang=`en`,this.kind=null,this.name=``,this.sensors=[],this.signs={},this.breaker=null,this.canStart=!1,this.outputEntity=``,this.mayStart=!1,this.inputEntity=``,this.stateMap={},this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.busy=!1,this.applied=null,this.conflict=null}willUpdate(e){e.has(`draft`)&&(this.conflict=null)}firstUpdated(){this.renderRoot.querySelector(`input[name=kind]`)?.focus()}get kinds(){let e=Object.entries(this.draft.working.sources).some(([e,t])=>t.kind===`battery`&&!this.draft.removed.has(e));return t_.filter(t=>t!==`battery`||!e)}get usedBy(){return pg(this.draft,this.sourceId,!0)}get shareOptions(){if(!this.external)return[];let{draft:e}=this;return Object.entries(e.stored.sources).filter(([t,n])=>(n.kind===`grid`||n.kind===`generator`)&&!e.removed.has(t)).filter(([t])=>o_(c_(e,t,!1),c_(e,t,!0))).map(([e,t])=>({id:e,name:s_(t.name)?t.name:e}))}get stale(){return this.applied!==null&&!o_(this.applied,this.sensors)}get external(){return this.kind===`grid`||this.kind===`generator`}get needsOutput(){return this.kind===`generator`&&(this.canStart||(this.answer?.asks.includes(`output_entity`)??!1))}reset(e){this.seq++,this.kind=e,this.name=``,this.sensors=[],this.signs={},this.breaker=null,this.sharedWith=void 0,this.canStart=!1,this.outputEntity=``,this.mayStart=!1,this.inputEntity=``,this.positionMap=void 0,this.stateMap={},this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.busy=!1,this.applied=null,this.conflict=null,this.capacity=null,this.groupId=void 0}async choose(e){this.reset(e);let t=this.seq;this.busy=!0;try{let n=await uc(this.hass,this.entryId,e);if(t!==this.seq)return;if(lc(n)){this.busy=!1,this.errors=Object.values(n.errors),this.errorSensor=n.sensor;return}this.name=n.name,this.sensors=n.entity_ids,this.signs=n.signs,this.capacity=n.capacity_kwh;let r=this.shareOptions.map(e=>e.id),i=n.entity_ids.map(e=>n.shared_with[e]).find(e=>e!==void 0&&r.includes(e));if(i!==void 0&&(this.sharedWith=i,this.groupId??=R()),n.entity_ids.length===0){this.busy=!1;return}await this.run()}catch{if(t!==this.seq)return;this.busy=!1,this.failed=!0,this.answer=null}}request(){let e={kind:this.kind,name:this.name,entity_ids:this.sensors,source_id:this.sourceId,signs:this.signs};return this.groupId!==void 0&&(e.group_id=this.groupId),this.capacity!==null&&(e.capacity_kwh=this.capacity),this.external&&this.breaker!==null&&(e.breaker_a=this.breaker),this.sharedWith!==void 0&&(e.shared_with=this.sharedWith),this.kind===`generator`&&(e.can_start=this.canStart,e.household_may_start=this.mayStart,this.outputEntity!==``&&(e.output_entity=this.outputEntity)),this.inputEntity!==``&&(e.input_entity=this.inputEntity),this.positionMap!==void 0&&(e.position_map=this.positionMap),Object.keys(this.stateMap).length>0&&(e.state_map=this.stateMap),e}async run(){let e=++this.seq,t=this.sensors;this.busy=!0,this.failed=!1,this.conflict=null,this.asked=this.name;try{let n=await dc(this.hass,this.entryId,this.request());if(e!==this.seq)return;if(this.busy=!1,lc(n)){this.errors=Object.values(n.errors),this.errorSensor=n.sensor,this.answer=null;return}this.errors=[],this.errorSensor=null,this.applied=t,this.answer=n;let r=n.shared_candidate;r!==null&&this.sharedWith===void 0&&(this.shareOptions.some(e=>e.id===r.id)?(this.sharedWith=r.id,this.groupId??=R()):this.sharedWith=i_,await this.run())}catch{if(e!==this.seq)return;this.busy=!1,this.failed=!0,this.answer=null}}change(e){e(),this.run()}onPickSensors(e){e.stopPropagation(),this.seq++,this.busy=!1;let t=e.detail.value;this.sensors=Array.isArray(t)?t.map(String):[],this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.stateMap={}}onReverse(e){e.stopPropagation();let{entity_id:t,sign:n}=e.detail;this.change(()=>this.signs={...this.signs,[t]:n})}onField(e,t){e.stopPropagation(),t(e.detail.value)}onShared(e){let t=e.target.value;this.change(()=>{this.sharedWith=t,t!==i_&&(this.groupId??=R())})}onOutput(e){this.onField(e,e=>this.change(()=>{this.outputEntity=typeof e==`string`?e:``,this.canStart=!0}))}onInput(e){this.onField(e,e=>this.change(()=>this.inputEntity=typeof e==`string`?e:``))}onPosition(e){e.stopPropagation(),this.change(()=>this.positionMap=e.detail.value??{})}onStateMap(e){e.stopPropagation(),this.change(()=>this.stateMap=e.detail.value??{})}get ready(){let e=this.answer;return e!==null&&!this.busy&&!this.stale&&!this.failed&&this.asked===this.name&&this.errors.length===0&&e.asks.length===0&&this.name.trim()!==``}stage(){let e=this.answer;if(!this.ready||e===null)return;let t=hf(this.draft,e);t===void 0?S(this,`ls-source-staged`,{id:this.sourceId,answer:e}):this.conflict=t}nameOfItem(e){let t=N(this.draft,e);if(t===void 0)return e;let n=this.draft.working[t][e]?.name,r=this.draft.stored[t][e]?.name;return s_(n)?n:s_(r)?r:e}noteText(e){let t=`admin.settings.note.${e}`,n=this.t(t);return n===t?void 0:n}renderKinds(){let{t:e}=this;return _`<fieldset>
      <legend>${e(`admin.settings.source_kind`)}</legend>
      ${this.kinds.map(t=>_`<label class="ls-choice">
            <input
              type="radio"
              name="kind"
              value=${t}
              .checked=${this.kind===t}
              @change=${()=>void this.choose(t)}
            />
            ${e(`admin.field.choice.source_kind.${t}`)}
          </label>`)}
    </fieldset>`}renderShare(){let e=this.shareOptions;if(e.length===0)return y;let t=this.sharedWith??i_;return _`<label class="ls-block ls-select">
      <span class="ls-legend">${this.t(`admin.settings.shares_input_with`)}</span>
      <select data-field="shared_with" @change=${this.onShared}>
        <option value=${i_} ?selected=${t===i_}>${this.t(`admin.settings.shares_none`)}</option>
        ${e.map(e=>_`<option value=${e.id} ?selected=${t===e.id}>${e.name}</option>`)}
      </select>
    </label>`}stuck(e){let t=this.sharedWith!==void 0&&this.sharedWith!==i_;return e.asks.some(n=>n===`position_map`&&e.position===null||n===`state_map`&&e.unmatched_states.length===0||n===`input_entity`&&!t||n===`output_entity`&&this.kind!==`generator`||n===`shared_with`&&e.shared_candidate===null)}renderQuestions(e){let{t,lang:n,hass:r}=this,i=e.position;return _` ${this.sharedWith!==void 0&&this.sharedWith!==i_&&(e.asks.includes(`input_entity`)||this.inputEntity!==``)?_`<ls-admin-entity-picker
            class="ls-block"
            .hass=${r}
            .filter=${{domains:r_}}
            .usedBy=${{}}
            .value=${this.inputEntity===``?null:this.inputEntity}
            .label=${t(`admin.settings.input_sensor`)}
            .error=${``}
            .t=${t}
            .lang=${n}
            @ls-field-change=${this.onInput}
          ></ls-admin-entity-picker>`:y}
    ${i===null?y:_`<ls-admin-state-map
              key="position_map"
              .label=${t(`admin.settings.position_map`)}
              .states=${i.states}
              .value=${this.positionMap??i.map}
              .choices=${i.members.map(e=>({value:e.id,label:e.name}))}
              .t=${t}
              .lang=${n}
              @ls-piece-update=${this.onPosition}
            ></ls-admin-state-map>
            ${e.asks.includes(`position_map`)?_`<div class="ls-actions">
                    <button
                      type="button"
                      data-action="use-map"
                      @click=${()=>this.change(()=>this.positionMap={...i.map})}
                    >
                      ${t(`admin.settings.use_map`)}
                    </button>
                  </div>`:y}`}
    ${e.unmatched_states.length===0?y:_`<ls-admin-state-map
            key="state_map"
            .label=${t(`admin.field.source.evidence:status.state_map`)}
            .states=${e.unmatched_states}
            .value=${this.stateMap}
            .choices=${this.ctx.status_values.map(e=>({value:e,label:t(`admin.field.choice.status_value.${e}`)}))}
            .t=${t}
            .lang=${n}
            @ls-piece-update=${this.onStateMap}
          ></ls-admin-state-map>`}`}renderGenerator(){let{t:e,lang:t,hass:n}=this;return _`<ls-admin-field
        class="ls-block"
        data-field="can_start"
        control="toggle"
        .label=${e(`admin.settings.can_start`)}
        .value=${this.canStart}
        .t=${e}
        .lang=${t}
        @ls-field-change=${this.onCanStart}
      ></ls-admin-field>
      ${this.needsOutput?_`<ls-admin-entity-picker
                class="ls-block"
                .hass=${n}
                .filter=${{domains:n_}}
                .usedBy=${{}}
                .value=${this.outputEntity===``?null:this.outputEntity}
                .label=${e(`admin.settings.output_entity`)}
                .error=${``}
                .t=${e}
                .lang=${t}
                @ls-field-change=${e=>this.onOutput(e)}
              ></ls-admin-entity-picker>
              <ls-admin-field
                class="ls-block"
                data-field="may_start"
                control="toggle"
                .label=${e(`admin.settings.may_start`)}
                .value=${this.mayStart}
                .t=${e}
                .lang=${t}
                @ls-field-change=${this.onMayStart}
              ></ls-admin-field>`:y}`}render(){if(this.ctx===void 0||this.draft===void 0)return y;let{t:e,lang:t,hass:n}=this,r=this.answer,i=this.kind,a=[...r?.notes??[],...r?.warnings??[]].map(e=>this.noteText(e)).filter(e=>e!==void 0),o=(r?.roles??[]).filter(e=>e.role===`flow`||e.role===`battery_power`);return _`${this.renderKinds()}
      ${i===null?y:_`<ls-admin-field
                class="ls-block"
                data-field="name"
                control="text"
                .label=${e(`admin.field.source.name`)}
                .value=${this.name}
                .t=${e}
                .lang=${t}
                @ls-field-change=${this.onName}
                @ls-field-blur=${this.onNameBlur}
              ></ls-admin-field>
              <ls-admin-entity-picker
                class="ls-block"
                .hass=${n}
                .filter=${i===`solar`?{domains:[`sensor`]}:H(a_)}
                multiple
                .usedBy=${this.usedBy}
                .value=${this.sensors}
                .label=${e(`admin.field.source.sensors`)}
                .error=${``}
                .t=${e}
                .lang=${t}
                @ls-field-change=${this.onPickSensors}
              ></ls-admin-entity-picker>
              ${(r===null||this.stale)&&this.sensors.length>0&&!this.busy?_`<div class="ls-stale">
                      ${this.stale?_`<span role="note">${e(`admin.settings.roles_stale`)}</span>`:y}
                      <button type="button" data-action="work-out" @click=${()=>void this.run()}>
                        ${e(`admin.settings.work_out_roles`)}
                      </button>
                    </div>`:y}
              ${this.renderShare()}
              ${this.external?_`<ls-admin-field
                      class="ls-block"
                      data-field="breaker"
                      control="number"
                      step="any"
                      unit="A"
                      .label=${e(`admin.settings.breaker_size`)}
                      .value=${this.breaker}
                      .t=${e}
                      .lang=${t}
                      @ls-field-change=${this.onBreaker}
                    ></ls-admin-field>`:y}
              ${i===`generator`?this.renderGenerator():y}`}
      ${this.busy?_`<div class="ls-block" role="status">${e(`admin.settings.working`)}</div>`:y}
      ${this.errors.map(t=>_`<div class="ls-error" role="alert">
            ${k(e,t)}${this.errorSensor===null?y:_` <bdi>${this.errorSensor}</bdi>`}
          </div>`)}
      ${this.conflict===null?y:_`<div class="ls-error" role="alert">
              ${e(`admin.error.other_source_edited`,{name:B(this.nameOfItem(this.conflict))})}
            </div>`}
      ${this.failed||r!==null&&!this.stale&&this.stuck(r)?_`<div class="ls-error" role="alert">${k(e,`infer_failed`)}</div>`:y}
      ${r===null||this.stale?y:this.renderQuestions(r)}
      ${r===null||this.stale?y:_`<ls-admin-roles
              .roles=${r.roles}
              .reversible=${o.map(e=>e.entity_id)}
              .hass=${n}
              .t=${e}
              .lang=${t}
              @ls-reverse=${this.onReverse}
            ></ls-admin-roles>`}
      ${a.length===0?y:_`<div class="ls-notes">${a.map(e=>_`<p role="note">${e}</p>`)}</div>`}
      <div class="ls-actions">
        <button type="button" data-action="add-to-changes" ?disabled=${!this.ready} @click=${()=>this.stage()}>
          ${e(`admin.settings.add_to_changes`)}
        </button>
        <button type="button" data-action="cancel" @click=${()=>S(this,`ls-cancel`,void 0)}>
          ${e(`admin.action.cancel`)}
        </button>
      </div>`}}),C(`ls-admin-source-remove-prompt`,class extends b{static{this.properties={open:{type:Boolean},sourceName:{type:String},tierNames:{attribute:!1},groupNames:{attribute:!1},dissolving:{attribute:!1},t:{attribute:!1},unchecked:{state:!0}}}static{this.styles=[...E,o`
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
      label {
        display: flex;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      input[type="checkbox"] {
        inline-size: 24px;
        block-size: 24px;
      }
    `]}constructor(){super(),this.open=!1,this.sourceName=``,this.tierNames=[],this.groupNames=[],this.dissolving=[],this.t=e=>e,this.unchecked=new Set}updated(e){this.open&&e.has(`open`)&&this.renderRoot.querySelector(`[role=alertdialog]`)?.focus()}willUpdate(e){e.has(`open`)&&!this.open&&(this.unchecked=new Set)}keydown(e){e.key===`Escape`&&(e.stopPropagation(),S(this,`ls-cancel`,void 0))}toggle(e,t){let n=new Set(this.unchecked);t?n.delete(e):n.add(e),this.unchecked=n}confirm(){let e=this.dissolving.filter(({id:e})=>!this.unchecked.has(e)).map(({id:e})=>e);S(this,`ls-remove-plan`,{plan:{removeGroups:e}})}render(){if(!this.open)return y;let{t:e}=this;return _`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-source-remove-title"
      aria-describedby="ls-source-remove-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${w(`mdi:alert-circle-outline`)}
        <strong id="ls-source-remove-title" class="ls-grow"
          >${e(`admin.settings.remove_source_title`,{name:B(this.sourceName)})}</strong
        >
      </div>
      <div id="ls-source-remove-body" class="ls-text">
        ${this.tierNames.length===0?y:_`<p>${e(`admin.settings.used_by_tiers`,{names:nu(this.tierNames)})}</p>`}
        ${this.groupNames.length===0?y:_`<p>${e(`admin.settings.used_by_groups`,{names:nu(this.groupNames)})}</p>`}
      </div>
      ${this.dissolving.map(({id:t,name:n})=>_`<label>
            <input
              type="checkbox"
              data-group=${t}
              .checked=${!this.unchecked.has(t)}
              @change=${e=>this.toggle(t,e.target.checked)}
            />
            ${e(`admin.settings.remove_group_too`,{name:B(n)})}
          </label>`)}
      <div class="ls-row">
        <button type="button" class="ls-primary" @click=${this.confirm}>${e(`admin.settings.take_out_of_them`)}</button>
        <button type="button" @click=${()=>S(this,`ls-cancel`,void 0)}>${e(`admin.action.cancel`)}</button>
      </div>
    </div>`}});var l_=(e,t)=>{let n=e.working.tiers[t]?.level;return typeof n==`number`?n:2**53-1};C(`ls-admin-tier-list`,class extends b{static{this.properties={draft:{attribute:!1},t:{attribute:!1},announcement:{state:!0},dragOrder:{state:!0}}}static{this.styles=[...E,o`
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
    `]}constructor(){super(),this.t=e=>e,this.announcement=``}ids(){return Object.keys(this.draft.working.tiers).sort((e,t)=>l_(this.draft,e)-l_(this.draft,t))}nameOf(e){let t=this.draft.working.tiers[e]?.name;return typeof t==`string`&&t!==``?t:e}move(e,t){let n=cp(this.draft,e,t);if(n===this.draft)return;let r=Object.keys(n.working.tiers).filter(e=>!n.removed.has(e)).sort((e,t)=>l_(n,e)-l_(n,t)).indexOf(e);this.refocus={id:e,dir:t<0?`up`:`down`},this.announcement=this.t(`admin.settings.moved`,{name:this.nameOf(e),position:r+1}),S(this,`ls-draft-change`,{draft:n})}liveIds(){return this.ids().filter(e=>!this.draft.removed.has(e))}down(e,t){this.drag={id:e,from:this.liveIds()},this.dragOrder=this.drag.from,t.currentTarget.setPointerCapture?.(t.pointerId)}moveTo(e){if(this.drag===void 0)return;let{id:t,from:n}=this.drag,r=new Map([...this.renderRoot.querySelectorAll(`li[data-id]`)].map(e=>[e.dataset.id??``,e])),i=n.filter(e=>e!==t),a=i.filter(t=>{let n=r.get(t)?.getBoundingClientRect();return n!==void 0&&n.top+n.height/2<e.clientY}).length;this.dragOrder=[...i.slice(0,a),t,...i.slice(a)]}up(){if(this.drag===void 0)return;let{from:e}=this.drag,t=this.dragOrder??e;this.drag=void 0,this.dragOrder=void 0,t.every((t,n)=>t===e[n])||S(this,`ls-draft-change`,{draft:sp(this.draft,t)})}cancel(){this.drag=void 0,this.dragOrder=void 0}updated(e){if(this.refocus!==void 0&&e.has(`draft`)){let{id:e,dir:t}=this.refocus;this.refocus=void 0,this.renderRoot.querySelector(`button[data-id="${e}"][data-dir="${t}"]`)?.focus()}}render(){if(this.draft===void 0)return y;let{t:e}=this,t=this.liveIds();return _`<ul>
        ${fo([...this.dragOrder??t,...this.ids().filter(e=>this.draft.removed.has(e))],e=>e,n=>{let r=this.nameOf(n),i=this.draft.removed.has(n);return _`<li data-id=${n} class=${this.drag?.id===n?`ls-dragging`:``}>
              ${i?y:_`<div class="ls-controls">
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
      <div class="ls-live" role="status" aria-live="polite">${this.announcement}</div>`}});var u_=e=>typeof e?.level==`number`?e.level:0,d_=e=>typeof e?.order==`number`?e.order:0,$=e=>typeof e==`string`?e:``;C(`ls-admin-settings`,class extends b{static{this.properties={hass:{attribute:!1},entryId:{attribute:!1},draft:{attribute:!1},ctx:{attribute:!1},errors:{attribute:!1},narrow:{type:Boolean},section:{type:String},resetKey:{attribute:!1},t:{attribute:!1},lang:{attribute:!1},openRows:{state:!0},menuFor:{state:!0},promptTier:{state:!0},promptSource:{state:!0},suggestions:{state:!0},resetNotices:{state:!0},failedRows:{state:!0},addingSource:{state:!0}}}static{this.styles=[...E,o`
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
    `]}constructor(){super(),this.pending=new Set,this.requested=new Map,this.nameOf=e=>this.hass===void 0?e:_o(this.hass,e),this.errors={},this.narrow=!1,this.section=void 0,this.t=e=>e,this.lang=`en`,this.openRows=new Set,this.suggestions={},this.resetNotices=new Set,this.failedRows=new Set,this.addingSource=!1}commit(e){this.draft=e,S(this,`ls-draft-change`,{draft:e})}withValue(e,t,n){let{working:r}=this.draft,i=e===`options`?`options`:e in r.tiers?`tiers`:e in r.loads?`loads`:e in r.sources?`sources`:e in r.input_groups?`input_groups`:void 0;if(i===void 0)return;if(i===`options`)return{...this.draft,working:{...r,options:L(r.options,t,n)}};let a=r[i];return{...this.draft,working:{...r,[i]:{...a,[e]:L(a[e],t,n)}}}}onItemChange(e){e.stopPropagation();let{id:t,key:n,value:r}=e.detail,i=this.withValue(t,n,r);i!==void 0&&(this.commit(i),n===`entity_id`&&t in i.working.loads&&(this.setFailed(t,!1),typeof r==`string`&&r!==``?this.pickTarget(t,r):this.requested.delete(t)))}onFocusOut(e){let t=e.composedPath(),n=t.map(e=>e instanceof HTMLElement&&e.localName===`ls-admin-field`?e.label:void 0),r=n.includes(this.t(`admin.field.load.name`)),i=n.includes(this.t(`admin.field.input_group.name`));if(!r&&!i)return;let a=t.find(e=>e instanceof HTMLElement&&e.dataset.row!==void 0)?.dataset.row??``,o=this.draft.working.loads[a];if(o!==void 0&&r){if(!P(o.name)||P(o.entity_id))return;let e=this.withValue(a,`name`,this.nameOf($(o.entity_id)));e!==void 0&&this.commit(e);return}let s=this.draft.working.input_groups[a];if(s===void 0||!i||!P(s.name)||!Array.isArray(s.members)||s.members.length===0)return;let c=s.members.map(e=>$(this.draft.working.sources[String(e)]?.name)).filter(e=>e!==``);if(c.length===0)return;let l=this.withValue(a,`name`,c.join(` / `));l!==void 0&&this.commit(l)}stagedEntities(e){let{working:t,stored:n,added:r,removed:i}=this.draft;return Object.entries(t.loads).filter(([t,a])=>t!==e&&!i.has(t)&&(t in r||!F(a,n.loads[t]))).map(([,e])=>$(e.entity_id)).filter(e=>e!==``)}async ask(e,t){let n=this.draft.working.loads[e],r={entity_id:t,staged_entities:this.stagedEntities(e)};typeof n?.tier_id==`string`&&(r.tier_id=n.tier_id),e in this.draft.added||(r.load_id=e),this.requested.set(e,t);try{let n=await cc(this.hass,this.entryId,r);return this.draft.working.loads[e]?.entity_id===t&&this.requested.get(e)===t?n:void 0}catch{this.requested.get(e)===t&&this.setFailed(e,!0)}}setFailed(e,t){if(this.failedRows.has(e)===t)return;let n=new Set(this.failedRows);t?n.add(e):n.delete(e),this.failedRows=n}async fetchKinds(e,t){let n=await this.ask(e,t);n!==void 0&&(this.suggestions={...this.suggestions,[e]:n})}async pickTarget(e,t){let n=await this.ask(e,t);if(n===void 0||!(e in this.draft.working.loads))return;let{draft:r,actionReset:i}=op(this.draft,e,n,{isNew:e in this.draft.added});this.suggestions={...this.suggestions,[e]:n};let a=new Set(this.resetNotices);i?a.add(e):a.delete(e),this.resetNotices=a,this.commit(r)}onItemPending(e){e.stopPropagation();let{id:t,key:n,pending:r}=e.detail;r?this.pending.add(`${t}:${n}`):this.pending.delete(`${t}:${n}`),S(this,`ls-item-pending`,{id:t,key:n,pending:r})}clearPending(e){for(let t of[...this.pending]){let n=t.indexOf(`:`),r=t.slice(0,n);(e===`all`||e.includes(r))&&(this.pending.delete(t),S(this,`ls-item-pending`,{id:r,key:t.slice(n+1),pending:!1}))}}close(e){this.clearPending(e);let t=new Set(this.openRows);for(let n of e)t.delete(n);this.openRows=t}willUpdate(e){e.has(`section`)&&this.section===`options`&&!this.openRows.has(`options`)&&(this.openRows=new Set(this.openRows).add(`options`)),e.has(`resetKey`)&&e.get(`resetKey`)!==void 0&&(this.clearPending(`all`),this.suggestions={},this.requested.clear(),this.resetNotices=new Set,this.failedRows=new Set,this.addingSource=!1)}focusRow(e){this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-row="${e}"] [data-action="undo"], [data-row="${e}"] .ls-menu-trigger`)?.focus())}closeMenu(e){this.menuFor=void 0,this.focusRow(e)}updated(e){e.has(`menuFor`)&&this.menuFor!==void 0&&this.renderRoot.querySelector(`.ls-menu button`)?.focus();for(let e of this.openRows){let t=$(this.draft.working.loads[e]?.entity_id);t!==``&&this.requested.get(e)!==t&&this.fetchKinds(e,t)}}toggle(e){if(this.openRows.has(e))return this.close([e]);this.draft.removed.has(e)||(this.openRows=new Set(this.openRows).add(e))}removeById(e,t){let n=dp(this.draft,e,t);this.close([e,...n.removalSets[e]?.removed??[]]),this.commit(n)}onRemove(e){if(this.menuFor=void 0,e in this.draft.working.tiers&&lp(this.draft,e).length>0)this.promptTier=e;else{if(e in this.draft.working.sources&&!(e in this.draft.added)){let{tiers:t,groups:n}=ip(this.draft,e);if(t.length+n.length>0){this.promptSource=e;return}}this.removeById(e),this.focusRow(e)}}onPlan(e){e.stopPropagation();let t=this.promptTier??this.promptSource;this.promptTier=void 0,this.promptSource=void 0,t!==void 0&&(this.removeById(t,e.detail.plan),this.focusRow(t))}onRevert(e){this.menuFor=void 0,this.close([e]),this.commit(pp(this.draft,e)),this.focusRow(e)}closeAdd(){this.addingSource=!1,this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-action=add-source]`)?.focus())}onSourceStaged(e){e.stopPropagation();let{id:t,answer:n}=e.detail;hf(this.draft,n)===void 0&&(this.addingSource=!1,this.openRows=new Set(this.openRows).add(t),this.commit(gf(this.draft,t,n)),this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-row="${t}"] .ls-row-toggle`)?.focus()))}onDraftEdit(e){e.stopPropagation(),this.commit(e.detail.draft)}addGroupRow(){let e=R();this.openRows=new Set(this.openRows).add(e),this.commit(_f(this.draft,e,{name:``,members:[]})),this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-row="${e}"] .ls-row-toggle`)?.focus())}rowHost(){return{hass:this.hass,entryId:this.entryId,draft:this.draft,ctx:this.ctx,errors:this.errors,resetKey:this.resetKey,t:this.t,lang:this.lang,openRows:this.openRows,menuFor:this.menuFor,resetNotices:this.resetNotices,failedRows:this.failedRows,suggestions:this.suggestions,toggle:e=>this.toggle(e),openMenu:e=>this.menuFor=e,closeMenu:e=>this.closeMenu(e),onRemove:e=>this.onRemove(e),onRevert:e=>this.onRevert(e),onUndo:e=>this.onUndo(e),leave:e=>this.leave(e)}}onUndo(e){this.commit(fp(this.draft,e))}add(e){if(e===`tier`){let[e,t]=ff(this.draft,this.ctx);return this.openRows=new Set(this.openRows).add(t),this.commit(e)}let t=this.tierIds().find(e=>!this.draft.removed.has(e));if(t===void 0)return;let[n,r]=pf(this.draft,t);this.openRows=new Set(this.openRows).add(r),this.commit(n)}async reveal(e){!this.openRows.has(e)&&!this.draft.removed.has(e)&&(this.openRows=new Set(this.openRows).add(e)),await this.updateComplete;let t=this.renderRoot.querySelector(`[data-row="${e}"] .ls-row-toggle`);t?.scrollIntoView?.({block:`center`}),t?.focus()}async showFirstProblem(){let e=[...this.renderRoot.querySelectorAll(`[data-row]`)].find(e=>Object.keys(this.errors[e.dataset.row??``]??{}).length>0)?.dataset.row;e!==void 0&&await this.reveal(e)}async openRow(e){return await this.updateComplete,[...this.renderRoot.querySelectorAll(`[data-row]`)].some(t=>t.dataset.row===e)?(await this.reveal(e),!0):!1}leave(e){e.preventDefault(),this.menuFor=void 0,S(this,`ls-leave`,{href:ug})}addedIds(e){return Object.keys(this.draft.working[e]).filter(e=>e in this.draft.added)}tierIds(){return Object.keys(this.draft.working.tiers).sort((e,t)=>u_(this.draft.working.tiers[e])-u_(this.draft.working.tiers[t]))}renderLoads(e){let{loads:t,tiers:n}=this.draft.working,r=new Map;for(let e of Object.keys(t)){let n=$(t[e]?.tier_id);r.set(n,[...r.get(n)??[],e])}let i=[...this.tierIds().filter(e=>r.has(e)),...[...r.keys()].filter(e=>!(e in n))],a=[];for(let e of i){let i=e in n?`${u_(n[e])} · ${$(n[e]?.name)||e}`:this.t(`admin.load.tier_missing`);a.push({key:`h:${e}`,heading:i});let o=(r.get(e)??[]).sort((e,n)=>d_(t[e])-d_(t[n]));for(let e of o)a.push({key:`r:${e}`,id:e})}return _`${fo(a,e=>e.key,n=>n.id===void 0?_`<h4>${n.heading}</h4>`:e_(this.rowHost(),`load`,n.id,t[n.id],e))}`}renderSourcePrompt(){let e=this.promptSource;if(e===void 0)return y;let{draft:t}=this,n=(e,n)=>$(t.working[e][n]?.name)||n,{tiers:r,groups:i,dissolving:a}=ip(t,e);return _`<ls-admin-source-remove-prompt
      open
      .sourceName=${$(t.working.sources[e]?.name)||e}
      .tierNames=${r.map(e=>n(`tiers`,e))}
      .groupNames=${i.map(e=>n(`input_groups`,e))}
      .dissolving=${a.map(e=>({id:e,name:n(`input_groups`,e)}))}
      .t=${this.t}
    ></ls-admin-source-remove-prompt>`}render(){if(this.draft===void 0||this.ctx===void 0)return y;let{t:e,draft:t}=this,n=dl(t,(e,t)=>lg(e,t,this.ctx),this.nameOf),r=new Set(n.items.map(e=>e.id));n.options!==void 0&&r.add(`options`);let i=e=>this.section===void 0||this.section===e,a=`ls-rows ${this.narrow?`ls-narrow`:``}`,o=this.promptTier,s=o===void 0?``:$(t.working.tiers[o]?.name)||o;return _`<div
      @ls-item-change=${this.onItemChange}
      @ls-item-pending=${this.onItemPending}
      @ls-draft-edit=${this.onDraftEdit}
      @ls-remove-plan=${this.onPlan}
      @ls-cancel=${e=>{e.stopPropagation();let t=this.promptTier??this.promptSource;this.promptTier=void 0,this.promptSource=void 0,t!==void 0&&this.focusRow(t)}}
      @ls-draft-change=${e=>this.draft=e.detail.draft}
      @focusout=${this.onFocusOut}
    >
      ${i(`options`)?_`
              <section class="ls-section" data-section="options">
                ${this.section===`options`?y:_`<h3>${e(`admin.settings.section.options`)}</h3>`}
                ${e_(this.rowHost(),`options`,`options`,t.working.options,r)}
              </section>
            `:y}
      ${i(`sources`)?_`
              <section class="ls-section" data-section="sources">
                ${this.section===`sources`?y:_`<h3>${e(`admin.settings.section.sources`)}</h3>`}
                ${this.addingSource?_`<ls-admin-source-add
                        .hass=${this.hass}
                        .entryId=${this.entryId}
                        .draft=${t}
                        .ctx=${this.ctx}
                        .t=${e}
                        .lang=${this.lang}
                        @ls-source-staged=${this.onSourceStaged}
                        @ls-cancel=${e=>{e.stopPropagation(),this.closeAdd()}}
                      ></ls-admin-source-add>`:y}
                ${this.renderSourcePrompt()}
                <div class=${a}>
                  ${fo(Object.keys(t.working.sources),e=>e,e=>e_(this.rowHost(),`source`,e,t.working.sources[e],r))}
                </div>
                <button type="button" data-action="add-source" @click=${()=>this.addingSource=!0}>
                  ${e(`admin.settings.add_source`)}
                </button>
              </section>
            `:y}
      ${i(`sources`)?_`
              <section class="ls-section" data-section="input_groups">
                <h3>${e(`admin.settings.section.input_groups`)}</h3>
                <div class=${a}>
                  ${fo(Object.keys(t.working.input_groups),e=>e,e=>e_(this.rowHost(),`input_group`,e,t.working.input_groups[e],r))}
                </div>
                <button type="button" data-action="add-group" @click=${()=>this.addGroupRow()}>
                  ${e(`admin.settings.add_group`)}
                </button>
              </section>
            `:y}
      ${i(`tiers`)?_`
              <section class="ls-section" data-section="tiers">
                ${this.section===`tiers`?y:_`<h3>${e(`admin.settings.section.tiers`)}</h3>`}
                ${o===void 0?y:_`<ls-admin-remove-prompt
                        open
                        .tierName=${s}
                        .loadNames=${lp(t,o).map(e=>$(t.working.loads[e]?.name)||e)}
                        .targets=${this.tierIds().filter(e=>e!==o&&!t.removed.has(e)).map(e=>({id:e,label:$(t.working.tiers[e]?.name)||e}))}
                        .t=${e}
                      ></ls-admin-remove-prompt>`}
                <ls-admin-tier-list .draft=${t} .t=${e}>
                  ${fo(this.tierIds(),e=>e,e=>_`<div slot=${e}>
                        ${e_(this.rowHost(),`tier`,e,t.working.tiers[e],r)}
                      </div>`)}
                </ls-admin-tier-list>
                <button type="button" data-action="add-tier" @click=${()=>this.add(`tier`)}>
                  ${e(`admin.settings.add_tier`)}
                </button>
              </section>
            `:y}
      ${i(`loads`)?_`
              <section class="ls-section" data-section="loads">
                ${this.section===`loads`?y:_`<h3>${e(`admin.settings.section.loads`)}</h3>`}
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
            `:y}
    </div>`}});var f_=1e3,p_=5e3,m_=5e3,h_={items:[]},g_=e=>`load_shedder.admin.draft.${e}`,__=e=>Object.values(e).some(e=>Object.keys(e).length>0),e1=class{get storedErrors(){return this.baseErrors}constructor(e,t){this.host=e,this.deps=t,this.errors={},this.earlierErrors=!1,this.storedChecked=!1,this.pending=new Set,this.validating=!1,this.saving=!1,this.notice=`none`,this.conflictNames=[],this.entryState=null,this.confirmRemovals=[],this.generation=0,this.entryId=``,this.baseErrors={},this.conflicted=!1,this.refetching=!1,this.silentFetching=!1,this.seq=0,this.epoch=0,this.session=0}get ctx(){return this.latestContext??this.config?.context}get count(){let e=this.draft;if(e===void 0)return 0;let t=this.changesOf(e);return t.items.length+(t.options===void 0?0:1)}get dirty(){return this.count>0}get busy(){return this.saving||this.refetching}get reloading(){return this.refetching}get inConflict(){return this.conflicted}get canSave(){return this.dirty&&!__(this.errors)&&this.pending.size===0&&!this.conflicted&&!this.busy}async open(e){await this.start(e,!0)}async start(e,t){e!==this.entryId&&(this.config=void 0,this.draft=void 0,this.latestContext=void 0,this.errors={},this.baseErrors={},this.earlierErrors=!1,this.storedChecked=!1,this.pending=new Set,this.entryState=null),this.entryId=e,this.session++,this.stopTimers(),this.invalidate(),this.conflicted=!1,this.saving=!1,this.refetching=!1,this.offered=void 0,this.confirmRemovals=[],this.notice=`none`,await this.load(this.session,t)}close(){this.session++,this.stopTimers(),this.invalidate(),this.saving=!1,this.refetching=!1}async load(e,t){let n;try{n=await ic(this.deps.hass(),this.entryId)}catch(n){if(e!==this.session)return;let r=mc(n)===`not_found`;if(!r&&t)throw n;this.notice=r?`not_loaded`:`load_failed`,this.host.requestUpdate(),this.retry=this.deps.setTimeout(()=>void this.load(e,!1),r?f_:m_);return}e===this.session&&(this.adopt(n),this.offerRestore(n),this.host.requestUpdate(),await this.validateEarlier())}offerRestore(e){let t=g_(this.entryId),n=null;try{n=this.deps.storage.getItem(t)}catch{return}let r=gp(e,n);r===null?n!==null&&this.forgetStored():`draft`in r?(this.offered=r.draft,this.notice=`restore`):(this.forgetStored(),this.notice=`restore_stale`)}adopt(e){let t=this.config?.revision===e.revision&&(this.notice===`restore`||this.notice===`save_failed`)?this.notice:`none`;t!==`restore`&&(this.offered=void 0),this.config=e,this.latestContext=void 0,this.replaceDraft(_c(e)),this.errors={},this.baseErrors={},this.earlierErrors=!1,this.storedChecked=!1,this.conflicted=!1,this.conflictNames=[],this.entryState=null,this.notice=t}replaceDraft(e){this.draft=e,this.generation++,this.pending.clear()}async validateEarlier(){let e=this.epoch,t=this.session,n=this.config;try{let r=await ac(this.deps.hass(),this.entryId,h_);if(t!==this.session)return;if(e!==this.epoch){n===this.config&&!this.busy&&await this.validateEarlier();return}this.storedChecked=!0,this.baseErrors=r.errors,this.earlierErrors=__(r.errors),this.latestContext=r.context,this.clearNotLoaded(),this.count===0&&(this.errors=this.baseErrors)}catch(n){if(e!==this.epoch||t!==this.session)return;mc(n)===`not_found`&&(this.notice=`not_loaded`)}this.host.requestUpdate()}update(e){this.busy||(this.draft=e,this.notice===`restore`&&(this.offered=void 0,this.notice=`none`),this.persist(e),this.scheduleValidate(),this.host.requestUpdate(),this.conflicted&&this.count===0&&this.reload())}scheduleValidate(){this.cancelDebounce(),this.count===0?(this.seq++,this.validating=!1,this.errors=this.baseErrors):this.debounce=this.deps.setTimeout(()=>void this.runValidate(),500)}async runValidate(){this.debounce=void 0;let e=this.draft;if(e===void 0)return;let t=this.changesOf(e);if(t.items.length===0&&t.options===void 0){this.validating=!1,this.errors=this.baseErrors,this.host.requestUpdate();return}let n=++this.seq,r=this.session;this.validating=!0,this.host.requestUpdate();try{let e=await ac(this.deps.hass(),this.entryId,t);if(n!==this.seq||r!==this.session)return;this.errors=e.errors,this.latestContext=e.context,this.clearNotLoaded()}catch(e){if(n!==this.seq||r!==this.session)return;mc(e)===`not_found`&&(this.notice=`not_loaded`)}this.validating=!1,this.host.requestUpdate()}clearNotLoaded(){this.notice===`not_loaded`&&(this.notice=`none`)}invalidate(){this.seq++,this.epoch++,this.validating=!1,this.cancelDebounce()}cancelDebounce(){this.debounce!==void 0&&this.deps.clearTimeout(this.debounce),this.debounce=void 0}stopTimers(){this.retry!==void 0&&this.deps.clearTimeout(this.retry),this.retry=void 0}setPending(e,t){t?this.pending.add(e):this.pending.delete(e),this.host.requestUpdate()}changesOf(e){let t=this.ctx;return dl(e,(n,r)=>lg(n,r,t??e.stored.context),e=>_o(this.deps.hass(),e))}persist(e){try{this.count>0?this.deps.storage.setItem(g_(this.entryId),hp(e)):this.deps.storage.removeItem(g_(this.entryId))}catch{}}forgetStored(){try{this.deps.storage.removeItem(g_(this.entryId))}catch{}}namesOf(e,t){let n=[];for(let r of t.items){if(r.op===`add`){n.push(String(r.data.name??r.id));continue}let t=N(e,r.id)??gc.find(([,t])=>r.id in e.stored[t])?.[1],i=t===void 0?void 0:e.working[t][r.id],a=t===void 0?void 0:e.stored[t][r.id],o=r.op===`remove`?a?.name:i?.name;n.push(typeof o==`string`&&o!==``?o:r.id)}return n}requestSave(){let e=this.draft;if(e===void 0||!this.canSave)return;let t=this.changesOf(e).items.filter(e=>e.op===`remove`);t.length===0?this.save():(this.confirmRemovals=this.namesOf(e,{items:t}),this.host.requestUpdate())}cancelRemovals(){this.confirmRemovals=[],this.host.requestUpdate()}async save(){let e=this.draft,t=this.config;if(e===void 0||t===void 0||!this.canSave)return;this.confirmRemovals=[];let n=this.changesOf(e);this.invalidate(),this.saving=!0,this.host.requestUpdate();let r=this.session;try{let e=await oc(this.deps.hass(),this.entryId,n,t.revision);if(r!==this.session)return;if(this.saving=!1,e.saved){this.forgetStored(),this.draft=void 0,this.generation++,this.pending.clear(),this.notice=`none`,this.refetching=!0,this.host.requestUpdate(),await this.refetch(r,0);return}this.errors=e.errors}catch(t){if(r!==this.session)return;this.saving=!1;let i=mc(t);i===`conflict`?(this.conflicted=!0,this.conflictNames=this.namesOf(e,n),this.notice=`conflict`):this.notice=i===`not_found`?`not_loaded`:`save_failed`}this.host.requestUpdate()}async refetch(e,t){try{let t=await ic(this.deps.hass(),this.entryId);if(e!==this.session)return;this.refetching=!1,this.adopt(t),this.host.requestUpdate(),await this.validateEarlier();return}catch{if(e!==this.session)return}if(t<1e4)this.retry=this.deps.setTimeout(()=>void this.refetch(e,t+f_),f_);else{if(this.notice!==`not_back`){this.notice=`not_back`,this.host.requestUpdate();let t=await pc(this.deps.hass(),this.entryId);if(e!==this.session)return;this.entryState=t,this.host.requestUpdate()}this.retry=this.deps.setTimeout(()=>void this.refetch(e,t),p_)}}keepEditing(){this.notice===`conflict`&&(this.notice=`none`),this.host.requestUpdate()}async reload(){this.forgetStored(),this.draft=void 0,await this.start(this.entryId,!1)}discardAll(){this.draft!==void 0&&(this.conflicted?this.reload():(this.invalidate(),this.forgetStored(),this.offered=void 0,this.confirmRemovals=[],this.replaceDraft(mp(this.draft)),this.errors=this.baseErrors,this.notice!==`not_back`&&(this.notice=`none`),this.host.requestUpdate()))}onOverviewRevision(e){let t=this.config;if(t===void 0||e===t.revision||this.saving||this.refetching)return;if(this.dirty){if(this.conflicted)return;this.conflicted=!0,this.conflictNames=this.draft===void 0?[]:this.namesOf(this.draft,this.changesOf(this.draft)),this.notice=`conflict`,this.host.requestUpdate();return}if(this.silentFetching)return;this.silentFetching=!0;let n=this.session;ic(this.deps.hass(),this.entryId).then(e=>{if(!(n!==this.session||this.saving||this.refetching)){if(this.dirty)this.onOverviewRevision(e.revision);else return this.invalidate(),this.adopt(e),this.host.requestUpdate(),this.validateEarlier()}}).catch(()=>void 0).finally(()=>{this.silentFetching=!1})}acceptRestore(){let e=this.offered;e!==void 0&&(this.offered=void 0,this.notice=`none`,this.replaceDraft(e),this.scheduleValidate(),this.host.requestUpdate())}declineRestore(){this.offered=void 0,this.forgetStored(),(this.notice===`restore`||this.notice===`restore_stale`)&&(this.notice=`none`),this.host.requestUpdate()}},t1=1e3,n1=3e4,r1=3e4,i1=5e3,a1=1e3,o1=5e3,s1=1e3;function c1(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,`-`).replace(/^-+|-+$/g,``)||`site`}function l1(e){let t=e=>String(e).padStart(2,`0`);return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}`}C(`load-shedder-admin-panel`,class extends b{static{this.properties={narrow:{type:Boolean},route:{attribute:!1},panel:{attribute:!1},_sites:{state:!0},_selected:{state:!0},_overview:{state:!0},_records:{state:!0},_route:{state:!0},_removed:{state:!0},_missing:{state:!0},_lost:{state:!0},_build:{state:!0},_error:{state:!0},_pending:{state:!0},_settingsFailed:{state:!0}}}static{this.styles=[...E,o`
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
      .ls-header.ls-wide {
        background: transparent;
        color: var(--ls-text);
        border-block-end: 0;
      }
      .ls-header-title {
        flex: 1 1 auto;
        min-inline-size: 0;
        font-size: 18px;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .ls-body {
        display: grid;
        gap: var(--ls-gap);
        padding-block: 16px;
        padding-inline: 16px;
      }
      .ls-header button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      .ls-header .ls-icon-button {
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
      }
      :host(:dir(rtl)) .ls-back .ls-icon {
        transform: scaleX(-1);
      }
      .ls-layout {
        display: grid;
        grid-template-columns: 190px minmax(0, 1fr);
        gap: var(--ls-gap);
        align-items: start;
      }
      .ls-status-slot:empty {
        display: none;
      }
      .ls-page-title {
        margin: 0;
        font-size: 16px;
        font-weight: 500;
      }
      .ls-page-intro {
        color: var(--ls-text-secondary);
        font-size: var(--ha-font-size-s, 12.5px);
      }
      .ls-page {
        display: grid;
        gap: var(--ls-gap);
        min-inline-size: 0;
      }
    `]}constructor(){super(),this.reload=()=>location.reload(),this._translator=ur(`en`),this._now=new Date,this._running=!1,this._generation=0,this._unsubs=[],this._attempt=0,this._settings=new e1(this,{hass:()=>this._hass,storage:window.sessionStorage,setTimeout:(e,t)=>setTimeout(e,t),clearTimeout:e=>clearTimeout(e)}),this._guarded=!1,this._onBeforeUnload=e=>{this._settings.dirty&&(e.preventDefault(),e.returnValue=``)},this._onDisconnected=()=>{this._running&&(this._lost=!0)},this._onReady=()=>{let e=this._hass,t=this._selected;this._running&&e!==void 0&&(this._readBuild(e),t!==void 0&&this._open(e,t))},this._onPopState=()=>{this._route=to(location.search),this._correctRoute();let e=new URLSearchParams(location.search).get(`config_entry`),t=this._sites?.some(t=>t.entry_id===e)??!1;e!==null&&e!==this._selected&&t&&(this._settings.dirty?(this._setEntryParam(this._selected),this._ask({kind:`switch`,entry:e})):(this._missing=!1,this._select(e,!0)))},this._monitorSwitch=()=>this.shadowRoot?.querySelector(`ls-admin-overview`)?.shadowRoot?.querySelector(`ls-admin-shedding-card`)?.shadowRoot?.querySelector(`ls-switch`),this._sheddingControl=()=>{let e=(this.shadowRoot?.querySelector(`ls-admin-overview`))?.shadowRoot?.querySelector(`ls-admin-shedding-card`);return e?.shadowRoot?.querySelector(`ls-button`)??e?.shadowRoot?.querySelector(`ls-switch`)},this.narrow=!1,this._sites=void 0,this._selected=void 0,this._overview=void 0,this._records=[],this._route=to(location.search),this._removed=!1,this._missing=!1,this._lost=!1,this._build=``,this._error=void 0,this._pending=void 0,this._settingsFailed=!1}set hass(e){this._hass?.language!==e.language&&(this._translator=ur(e.language)),this._hass=e,this._start(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),window.addEventListener(`popstate`,this._onPopState),this._start()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener(`popstate`,this._onPopState),this._stop()}_setEntryParam(e){if(e===void 0)return;let t=new URLSearchParams(location.search);t.get(`config_entry`)!==e&&(t.set(`config_entry`,e),history.replaceState(null,``,`${location.pathname}?${t.toString()}${location.hash}`))}_section(){return this._route.section??(this.narrow?void 0:`overview`)}_go(e){this._goTo({section:e,item:void 0})}_goTo(e){(e.section!==this._route.section||e.item!==this._route.item)&&(history.pushState(null,``,`${location.pathname}${no(location.search,e)}${location.hash}`),this._route=e,this._correctRoute())}_correctRoute(){let e=new URLSearchParams(location.search),{section:t,item:n}=this._route,r=this._settings.draft,i=e.has(`section`)&&t===void 0,a=e.has(`item`)&&t===void 0,o={section:t,item:t===void 0?void 0:n};if(o.item!==void 0&&r!==void 0){let e=eo(r,o.item);o=e===void 0?{section:t,item:void 0}:{section:e,item:o.item}}(i||a||o.section!==t||o.item!==n)&&(history.replaceState(null,``,`${location.pathname}${no(location.search,o)}${location.hash}`),this._route=o)}_dropItem(){if(this._route.item===void 0&&!new URLSearchParams(location.search).has(`item`))return;let e={section:this._route.section,item:void 0};history.replaceState(null,``,`${location.pathname}${no(location.search,e)}${location.hash}`),this._route=e}_start(){let e=this._hass;if(this._running||e===void 0||!this.isConnected||e.user?.is_admin===!1)return;this._running=!0,this._listening=e.connection,this._listening?.addEventListener?.(`disconnected`,this._onDisconnected),this._listening?.addEventListener?.(`ready`,this._onReady),this._clock=setInterval(()=>{this._now=new Date,this.requestUpdate()},r1),this._readBuild(e);let t=this._generation;ec(e).then(e=>{if(t!==this._generation||!this._running)return;this._sites=[...e].sort((e,t)=>e.name.localeCompare(t.name));let n=new URLSearchParams(location.search).get(`config_entry`),r=this._sites.find(e=>e.entry_id===n);this._missing=n!==null&&r===void 0&&this._sites.length>0;let i=r??this._sites[0];i!==void 0&&this._select(i.entry_id),this._correctRoute()},e=>{t===this._generation&&(this._sites=[],this._error=dr(e))})}_stop(){this._running=!1,this._generation+=1,this._listening?.removeEventListener?.(`disconnected`,this._onDisconnected),this._listening?.removeEventListener?.(`ready`,this._onReady),this._listening=void 0,this._clock!==void 0&&clearInterval(this._clock),this._clock=void 0,this._closeSubscriptions(),this._attempt=0,this._closeSettings(),this._syncGuard()}_closeSettings(){this._settingsRetry!==void 0&&clearTimeout(this._settingsRetry),this._settingsRetry=void 0,this._settingsFor=void 0,this._settingsFailed=!1,this._settings.close()}_openSettings(e){this._settingsFor!==e&&this._hass!==void 0&&(this._settingsFor=e,this._settings.open(e).then(()=>{this._settingsFor===e&&(this._settingsFailed=!1,this._correctRoute())},()=>{this._settingsFor===e&&(this._settingsFor=void 0,this._settingsFailed=!0,this._settingsRetry=setTimeout(()=>{this._settingsRetry=void 0,this._running&&this._selected===e&&this._openSettings(e)},o1))}))}_syncGuard(){let e=this._running&&this._settings.dirty;e!==this._guarded&&(this._guarded=e,e?window.addEventListener(`beforeunload`,this._onBeforeUnload):window.removeEventListener(`beforeunload`,this._onBeforeUnload))}updated(){this._refocus!==void 0&&this._restoreFocus(),this._syncGuard(),this._openItem()}_openItem(){let{section:e,item:t}=this._route,n=t===void 0?void 0:`${this._selected}:${e}:${t}`;if(n===void 0){this._openedItem=void 0;return}let r=this.renderRoot.querySelector(`ls-admin-settings`);r!==null&&this._openedItem!==n&&(this._openedItem=n,r.openRow(t))}_closeSubscriptions(){this._retry!==void 0&&clearTimeout(this._retry),this._retry=void 0;let e=this._unsubs;this._unsubs=[];for(let t of e)try{Promise.resolve(t()).catch(()=>void 0)}catch{}}_select(e,t=!1){let n=this._hass,r=this._selected!==void 0&&this._selected!==e;this._selected=e,this._overview=void 0,this._records=[],this._removed=!1,this._pending=void 0,r&&(t||this._dropItem(),this._setEntryParam(e)),this._closeSettings(),this._openSettings(e),n!==void 0&&this._open(n,e)}_open(e,t){this._closeSubscriptions();let n=++this._generation;this._attempt=0,this._connect(e,t,n)}_connect(e,t,n){let r=()=>n===this._generation;this._records=[],Promise.allSettled([tc(e,t,e=>{r()&&this._onOverview(e)}),nc(e,t,e=>{r()&&this._onTrace(e)})]).then(i=>{let a=i.flatMap(e=>e.status===`fulfilled`?[e.value]:[]);if(!r()){for(let e of a)e();return}if(a.length===i.length){this._unsubs=a,this._attempt=0,this._lost=!1;return}for(let e of a)e();this._lost=!0;let o=Math.min(t1*2**this._attempt,n1);this._attempt+=1,this._retry=setTimeout(()=>{this._retry=void 0,r()&&this._connect(this._hass??e,t,n)},o)})}_readBuild(e){fr(e).then(e=>{this._running&&typeof e?.build==`string`&&(this._build=e.build)},()=>void 0)}_onOverview(e){if(this._lost=!1,`removed`in e){this._removed=!0,this._overview=void 0;return}this._overview=e,this._correctRoute();let t=this._selected;typeof e.revision==`string`&&t!==void 0&&this._settingsFor===t&&this._settings.onOverviewRevision(e.revision)}_onTrace(e){if(this._lost=!1,e.removed===!0)return;let t=e.reset===!0?e.records:[...this._records,...e.records];this._records=t.length>s1?t.slice(-1e3):t}_siteName(){return this._overview?.name??this._sites?.find(e=>e.entry_id===this._selected)?.name??``}async _service(e,t,n){try{await this._hass?.callService(`load_shedder`,e,t,n,!1),this._error=void 0}catch(e){let t=dr(e);this._error=t===``?this._translator.t(`common.error_generic`):this._translator.t(`common.error`,{message:t})}}_ask(e,t){let n=t?.detail?.trigger;this._trigger=n??t?.currentTarget,this._pending=e}async _closeConfirm(){let e=this._trigger;this._pending=void 0,this._trigger=void 0,await this.updateComplete,e?.isConnected&&e.focus()}async _confirmed(){let e=this._pending,t=this._selected,n=this._trigger;if(e===void 0){if(this._settings.confirmRemovals.length===0)return;await this._closeConfirm(),await this._settings.save()}else if(t!==void 0)switch(await this._closeConfirm(),e.kind){case`release_all`:await this._service(`release_all`,{config_entry_id:t}),this._keepFocus(n,this._sheddingControl);return;case`monitor_only`:await this._service(`set_monitor_only`,{config_entry_id:t,enabled:e.enabled}),this._keepFocus(n,this._monitorSwitch);return;case`switch`:this._settings.discardAll(),this._missing=!1,this._select(e.entry);return;case`discard`:this._settings.discardAll();return;case`leave`:ar(e.href)}}async _cancelled(){this._pending===void 0&&this._settings.cancelRemovals(),await this._closeConfirm()}_leave(e,t){t!==void 0&&(t.preventDefault(),this._trigger=t.currentTarget),this._settings.dirty?this._pending={kind:`leave`,href:e}:ar(e)}_onAction(e){let{action:t,entityId:n,trigger:r,fallback:i}=e.detail;this._service(t,{},{entity_id:n}).then(()=>{r!=null&&i!==void 0&&this._keepFocus(r,i)})}_keepFocus(e,t){e!==void 0&&(clearTimeout(this._refocusTimer),this._refocus={trigger:e,fallback:t},this._refocusTimer=setTimeout(()=>this._refocus=void 0,i1),this._restoreFocus())}async _restoreFocus(){let e=this._refocus,t=this.shadowRoot?.querySelector(`ls-admin-overview`);if(e===void 0||!t)return;await t.updateComplete;let n=[...t.shadowRoot?.querySelectorAll(`.ls-cards > *`)??[]];await Promise.all(n.map(e=>e.updateComplete)),this._refocus!==e||e.trigger.isConnected||(this._refocus=void 0,clearTimeout(this._refocusTimer),(document.activeElement===null||document.activeElement===document.body)&&e.fallback()?.focus())}async _export(){let e=this._hass,t=this._selected;if(e!==void 0&&t!==void 0)try{let n=await rc(e,t),r=new Blob([JSON.stringify(n,null,2)],{type:`application/json`}),i=URL.createObjectURL(r),a=document.createElement(`a`);a.href=i,a.download=`load-shedder-${c1(this._siteName())}-${l1(new Date)}.json`,a.hidden=!0,document.body.append(a),a.click(),a.remove(),setTimeout(()=>URL.revokeObjectURL(i),a1),this._error=void 0}catch(e){this._error=this._translator.t(`admin.export.failed`,{message:dr(e)})}}willUpdate(){this.setAttribute(`dir`,this._translator.dir)}_header(){let{t:e}=this._translator,t=this._sites??[],n=this._section(),r=this.narrow&&n!==void 0,i=this._siteName(),a=r?e(ga[n]):i===``?e(`admin.title`):e(`panel.title_site`,{site:i}),o=this._overview?.loads.some(e=>e.state===`shed`)??!1;return _`<div class="ls-header ${this.narrow?``:`ls-wide`}">
      ${r?_`<button
              type="button"
              class="ls-icon-button ls-back"
              aria-label=${e(`admin.nav.back`)}
              @click=${()=>this._go(void 0)}
            >
              ${w(`mdi:arrow-left`)}
            </button>`:this.narrow?_`<button
                type="button"
                class="ls-icon-button"
                aria-label=${e(`panel.menu`)}
                @click=${()=>S(this,`hass-toggle-menu`,void 0)}
              >
                ${w(`mdi:menu`)}
              </button>`:y}
      <div class="ls-header-title">${a}</div>
      ${t.length>1&&!r?_`<select
              aria-label=${e(`admin.site`)}
              @change=${e=>{let t=e.target;if(this._settings.dirty&&t.value!==this._selected){let n=t.value;t.value=this._selected??n,this._ask({kind:`switch`,entry:n},e)}else this._missing=!1,this._select(t.value)}}
            >
              ${t.map(e=>_`<option value=${e.entry_id} ?selected=${e.entry_id===this._selected}>${e.name}</option>`)}
            </select>`:y}
      ${t.length>0&&this._hass?.user?.is_admin!==!1?_`<ls-admin-menu
              .anyShed=${o}
              .releaseActive=${this._overview?.release_active===!0}
              .t=${e}
              @ls-menu=${e=>this._onMenu(e)}
            ></ls-admin-menu>`:y}
    </div>`}_onMenu(e){switch(e.detail.action){case`export`:this._export();return;case`release_all`:this._ask({kind:`release_all`},e);return;case`cancel_release`:this._cancelRelease();return;case`open_in_ha`:this._leave(ug,e)}}async _cancelRelease(e){let t=this._selected;t!==void 0&&(await this._service(`cancel_release`,{config_entry_id:t}),this._keepFocus(e,this._sheddingControl))}_banners(){let{t:e}=this._translator;return _`
      ${this._build!==``&&this._build!==`77ad1072d199`?_`<ls-banner
              kind="warning"
              .text=${e(`banner.reload_needed`)}
              .actionLabel=${e(`banner.reload`)}
              @ls-banner-action=${()=>this.reload()}
            ></ls-banner>`:y}
      ${this._lost?_`<ls-banner kind="warning" .text=${e(`banner.connection_lost`)}></ls-banner>`:y}
      ${this._error===void 0?y:_`<ls-banner kind="warning" .text=${this._error}></ls-banner>`}
      ${this._removed?_`<ls-banner kind="warning" .text=${e(`admin.banner.removed`)}></ls-banner>`:y}
      ${this._missing?_`<ls-banner kind="warning" .text=${e(`admin.banner.site_not_loaded`)}></ls-banner>`:y}
    `}_confirm(){let{t:e}=this._translator,t=this._settings.confirmRemovals,n=this._pending??(t.length>0?{kind:`remove`}:void 0),r=``,i=``;switch(n?.kind){case void 0:break;case`release_all`:r=e(`admin.action.release_all`),i=e(`admin.confirm.release_all`);break;case`monitor_only`:r=e(n.enabled?`admin.action.monitor_only_on`:`admin.action.monitor_only_off`),i=e(n.enabled?`admin.confirm.monitor_only_on`:`admin.confirm.monitor_only_off`);break;case`switch`:case`discard`:r=e(`admin.settings.discard`),i=e(`admin.settings.discard_confirm`);break;case`leave`:r=e(`admin.settings.open_in_ha`),i=e(`admin.settings.leave_confirm`);break;case`remove`:r=e(`admin.settings.remove`),i=`${e(`admin.settings.remove_warning`)} ${t.join(`, `)}`}return _`<ls-admin-confirm
      .open=${n!==void 0}
      .title=${r}
      .body=${i}
      .confirmLabel=${e(`admin.action.confirm`)}
      .cancelLabel=${e(`admin.action.cancel`)}
      @ls-confirm=${()=>void this._confirmed()}
      @ls-cancel=${()=>void this._cancelled()}
    ></ls-admin-confirm>`}_settingsBanners(){let{t:e}=this._translator,t=this._settings,n=e=>_`<ls-banner kind="warning" .text=${e}></ls-banner>`,r=t.entryState===null?`?`:t.entryState,i=`admin.settings.entry_state.${r}`,a=e(i)===i?r:e(i);return _`
      ${t.notice===`not_loaded`?n(e(`admin.settings.not_loaded`)):y}
      ${t.notice===`load_failed`||this._settingsFailed?n(e(`admin.settings.load_failed`)):y}
      ${t.earlierErrors?n(e(`admin.settings.earlier_problems`)):y}
      ${t.notice===`restore_stale`?n(e(`admin.settings.restore_stale`)):y}
      ${t.notice===`save_failed`?n(e(`admin.settings.save_failed`)):y}
      ${t.notice===`restore`?_`<div class="ls-banner" role="status">
              ${w(`mdi:information-outline`)}<span class="ls-grow">${e(`admin.settings.restore`)}</span>
              <button type="button" ?disabled=${t.busy} @click=${()=>t.acceptRestore()}>
                ${e(`admin.settings.restore_action`)}
              </button>
              <button type="button" ?disabled=${t.busy} @click=${()=>t.declineRestore()}>
                ${e(`admin.settings.discard`)}
              </button>
            </div>`:y}
      ${t.notice===`not_back`?_`${n(e(`admin.settings.not_back`,{state:a}))}
              <a href=${ug} @click=${e=>this._leave(ug,e)}>${e(`admin.settings.open_in_ha`)}</a>`:y}
    `}_settingsView(){let{t:e,lang:t}=this._translator,n=this._settings,r=this._selected,i=n.draft,a=n.ctx;return _`
      ${this._settingsBanners()}
      ${i===void 0&&r!==void 0&&n.notice===`none`&&!this._settingsFailed?_`<ls-banner
              kind="info"
              .text=${e(n.reloading?`admin.settings.reloading`:`admin.settings.loading`)}
            ></ls-banner>`:y}
      ${i===void 0||a===void 0||r===void 0||this._hass===void 0?y:_`<ls-admin-settings
              ?inert=${n.busy}
              .hass=${this._hass}
              .entryId=${r}
              .draft=${i}
              .ctx=${a}
              .errors=${n.errors}
              .narrow=${this.narrow}
              .section=${this._section()}
              .t=${e}
              .lang=${t}
              .resetKey=${n.generation}
              @ls-draft-change=${e=>n.update(e.detail.draft)}
              @ls-item-pending=${e=>n.setPending(`${e.detail.id}:${e.detail.key}`,e.detail.pending)}
              @ls-leave=${e=>this._leave(e.detail.href)}
            ></ls-admin-settings>`}
    `}_firstProblem(){let e=this._settings.draft;if(e===void 0)return;let t=new Set(Object.keys(this._settings.errors).filter(e=>Object.keys(this._settings.errors[e]??{}).length>0)),{working:n}=e,r={sources:[...Object.keys(n.sources),...Object.keys(n.input_groups)],tiers:Object.keys(n.tiers),loads:Object.keys(n.loads),options:[`options`]},i=this._section(),a=[`sources`,`tiers`,`loads`,`options`].sort((e,t)=>Number(t===i)-Number(e===i));for(let e of a){let n=r[e].find(e=>t.has(e));if(n!==void 0)return n}return[...t][0]}async _showProblem(){let e=this._firstProblem();e!==void 0&&await this._showItem(e)}async _showItem(e,t){let n=this._settings.draft,r=n===void 0?t:eo(n,e);r!==void 0&&(this._openedItem=void 0,this._goTo({section:r,item:e}),await this.updateComplete,this._openItem())}_changeBar(){let{t:e}=this._translator,t=this._settings,n=t.draft,r=Object.values(t.errors).reduce((e,t)=>e+Object.keys(t).length,0);return _`
      ${n!==void 0&&(t.dirty||t.inConflict)?_`<ls-admin-change-bar
              .count=${t.count}
              .problems=${r}
              .canSave=${t.canSave}
              .saving=${t.saving}
              .busy=${t.busy}
              .notice=${t.notice}
              .conflict=${t.inConflict}
              .conflictNames=${t.conflictNames}
              .narrow=${this.narrow}
              .t=${e}
              @ls-show-problems=${()=>void this._showProblem()}
              @ls-discard=${e=>t.dirty?this._ask({kind:`discard`},e):t.discardAll()}
              @ls-save=${()=>t.requestSave()}
              @ls-reload=${()=>void t.reload()}
              @ls-keep-editing=${()=>t.keepEditing()}
            ></ls-admin-change-bar>`:y}
    `}_page(e){let{t,lang:n}=this._translator,r=this._overview;return _a(e)?_`<div>
          <h2 class="ls-page-title">${t(ga[e])}</h2>
          <div class="ls-page-intro">${t(`admin.section.${e}.intro`)}</div>
        </div>
        ${this._settingsView()}`:e===`activity`?_`<div>
          <h2 class="ls-page-title">${t(ga[e])}</h2>
          <div class="ls-page-intro">${t(`admin.section.activity.intro`)}</div>
        </div>
        ${nr(this._selected,_`<ls-admin-trace .records=${this._records} .now=${this._now} .t=${t} .lang=${n}></ls-admin-trace>`)}`:r===void 0?y:_`<ls-admin-overview
          .overview=${r}
          .now=${this._now}
          .t=${t}
          .lang=${n}
          .stored=${this._settings.storedChecked?this._settings.draft?.stored:void 0}
          .storedErrors=${this._settings.storedErrors}
          @ls-admin-action=${e=>this._onAction(e)}
          @ls-fix=${e=>void this._showItem(e.detail.id,e.detail.section)}
          @ls-navigate=${e=>this._go(e.detail.section)}
          @ls-monitor-only=${e=>this._ask({kind:`monitor_only`,enabled:e.detail.enabled},e)}
          @ls-release-all=${e=>this._ask({kind:`release_all`},e)}
          @ls-cancel-release=${e=>void this._cancelRelease(e.detail?.trigger)}
        ></ls-admin-overview>`}_badges(){let e=this._settings.draft;if(e===void 0||!this._settings.storedChecked)return{};let t={},n={};for(let[t,r]of Object.entries(this._settings.errors)){if(Object.keys(r).length===0)continue;let i=eo(e,t);i!==void 0&&(n[i]=(n[i]??0)+1)}for(let e of[`sources`,`tiers`,`loads`,`options`]){let r=n[e]??0;r>0&&(t[e]={tone:`error`,label:String(r),accessible:this._translator.t(r===1?`admin.settings.problem_count_one`:`admin.settings.problem_count`,{count:r})})}let{stored:r}=e;for(let e of[`tiers`,`loads`])t[e]===void 0&&Object.keys(r[e]).length===0&&(t[e]={tone:`warning`,label:this._translator.t(`admin.nav.set_up`)});return t}_nav(e){return _`<ls-admin-nav
      .current=${this._section()}
      .badges=${this._badges()}
      .variant=${e}
      .t=${this._translator.t}
      @ls-navigate=${e=>this._go(e.detail.section)}
    ></ls-admin-nav>`}_content(){let{t:e}=this._translator,t=this._sites;if(t===void 0)return _`<ls-banner kind="info" .text=${e(`admin.sites_loading`)}></ls-banner>`;if(t.length===0)return _`<ls-banner kind="info" .text=${e(`admin.sites_empty`)}></ls-banner>`;let n=this._section(),r=n===void 0?_`<div class="ls-page">
            <div class="ls-status-slot">
              ${this._overview===void 0?y:_`<ls-admin-status-card
                      .overview=${this._overview}
                      .t=${this._translator.t}
                      .lang=${this._translator.lang}
                    ></ls-admin-status-card>`}
            </div>
            ${this._nav(`list`)}
          </div>`:this.narrow?_`<div class="ls-page">${this._page(n)}</div>`:_`<div class="ls-layout">
              ${this._nav(`side`)}
              <div class="ls-page">${this._page(n)}</div>
            </div>`;return _`${this._confirm()} ${r} ${this._changeBar()}`}render(){if(this._hass===void 0)return y;let{t:e}=this._translator;if(this._hass.user?.is_admin===!1)return _`${this._header()}
        <div class="ls-body"><ls-banner kind="warning" .text=${e(`admin.not_admin`)}></ls-banner></div>`;try{return _`${this._header()}
        <div class="ls-body ls-container">${this._banners()} ${this._content()}</div>`}catch{return _`${this._header()}
        <div class="ls-body">
          <ls-banner kind="warning" .text=${e(`admin.banner.render_error`)}></ls-banner>
        </div>`}}});