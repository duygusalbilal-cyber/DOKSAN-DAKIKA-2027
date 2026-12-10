export default function BrandLogo({placement, decorative=false}:{
  placement:"menu"|"welcome"|"career";
  decorative?:boolean;
}){
  const size=placement==="menu"?192:512;
  return <img className={`dd27-brand-icon dd27-brand-icon--${placement}`}
    src={`./icon-${size}.png`} width={size} height={size}
    alt={decorative?"":"Doksan Dakika 2027"}/>;
}
