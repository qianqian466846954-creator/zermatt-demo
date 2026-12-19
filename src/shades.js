export const land=`
 var n=normalize(nrm);var map=textureSample(aerial,samp,tc).rgb;
 var cityUV=townUV(pos);var summitUV=vec2f((pos.x+5000.)/4000.,(5000.-pos.z)/4000.);
 map=mix(map,textureSample(valley,samp,cityUV).rgb,weight(cityUV));
 map=mix(map,textureSample(summit,samp,summitUV).rgb,weight(summitUV));
 var g=dot(map,vec3f(.27,.62,.11));
 var st=pos.xz+pos.y*vec2f(.64,.33);
 var breakup=fb(st*.022)+.35*fb(st*.103)-.675;
 var rock=textureSample(stone,samp,st*.013).g;
 var snow=smoothstep(1680.,2350.,pos.y+breakup*260.)*smoothstep(.38,.69,g+breakup*.26+.21*(n.y-.68));
 var light=smoothstep(-.23,.76,dot(n,sun())+breakup*.22);
 var grass=smoothstep(.61,.93,n.y+breakup*.27)*(1.-smoothstep(1040.,1740.,pos.y+breakup*480.));
 var dark=1.-smoothstep(.16,.47,g+breakup*.18);
 var glade=mix(vec3f(.37,.565,.205),vec3f(.056,.182,.148),dark)*(.43+g*.92);
 var grey=mix(vec3f(.15,.24,.34),vec3f(.62,.6,.56),smoothstep(.13,.8,g));
 var rockCol=mix(grey,glade,grass);
 var color=mix(rockCol,vec3f(.93,.98,1.),snow)*(.81+.31*rock+.38*breakup);
 var urban=weight(cityUV)*(1.-smoothstep(184.,265.,pos.y))*(1.-smoothstep(.01,.061,abs(map.g-map.b)));
 color=mix(color,map*.82,urban*.9);
 color=mix(color,map*(.81+rock*.35),.27);
 var shade=smoothstep(.36,.64,fb(pos.xz*.00077+.42*fb(pos.xz*.003)));
 var day=color*mix(vec3f(.44,.66,.94),vec3f(1.15,1.13,1.02),light*(.49+.51*shade));
 day*=mix(vec3f(.59,.73,.88),vec3f(1.),vis);
 let grassland=grass*(1.-urban)*(1.-snow);
 let flecks=fb(pos.xz*.125+fb(pos.xz*.02)*3.);
 let bands=fb(pos.xz*.022+.4*flecks);
 let tuft=mix(vec3f(.61,.72,.62),vec3f(1.18,1.15,.81),smoothstep(.24,.75,flecks*.6+bands*.4));
 let detail=1.-smoothstep(210.,1350.,distance(pos,eye));
 let small=textureSample(stone,samp,st*.43).g;
 day*=mix(vec3f(1.),tuft*(.72+.48*rock+.27*small),detail*grassland*.89);
 day*=mix(vec3f(1.),vec3f(.81+.39*fb(st*.71)),grassland*detail);
 var nightC=(color*.84+.06)*vec3f(.29,.52,.82)*(.4+.68*max(0.,dot(n,axis))+.45*snow);
 nightC=mix(nightC,dot(nightC,vec3f(.3,.6,.1))*vec3f(.56,1.05,1.55),.66);
 nightC*=mix(vec3f(1.),tuft,detail*grassland*.63);
 nightC+=heat*vec3f(.31,.152,.056)*stage;
 return mist(mix(day,nightC,night),pos,eye,night);
`
export const town=`
 var n=normalize(nrm);
 var light=.5+.5*dot(n,sun());
 var roof=mix(vec3f(.23,.26,.31),vec3f(.47,.42,.36),tc.x);
 var wall=mix(vec3f(.47,.37,.29),vec3f(.96,.91,.82),tc.x);
 var day=mix(wall,roof,tc.y)*mix(vec3f(.36,.50,.68),vec3f(1.26,1.2,1.1),light);
 var dark=mix(vec3f(.10,.16,.22),vec3f(.12,.20,.31),tc.y)*(.30+.6*light)*(.63+tc.x*.63);
 var high=clamp((pos.y-145.)*.008,0.,1.);
 var patina=smoothstep(.18,.68,fb(pos.xz*.09+pos.yy*.12));
 day*=.70+.18*tc.x+.12*patina;
 day*=mix(vec3f(.54,.64,.83),vec3f(1.05,1.01,.96),vis);
 day=mix(day,vec3f(.31,.48,.65),.12);
 dark*=.86+.16*patina;
 dark+=heat*vec3f(.255,.105,.023)*mix(.9,.32,tc.y)*stage;
 return mist(mix(day,dark,night),pos,eye,night);
`
export const trees=`
 var lam=clamp(.54+.47*nrm.x+.29*nrm.z,.26,1.1);
 var color=mix(vec3f(.018,.081,.077),vec3f(.21,.395,.193),tc.x*.49+tc.y*.51)*(.54+.54*lam);
 color=mix(color,vec3f(.016,.063,.081)*(.28+.69*tc.y),night);
 return mist(color,pos,eye,night);
`
export const ground=`
 var st=pos.xz;
 var amount=smoothstep(.42,.85,abs(tc.x)+smoothstep(148.18,149.64,tc.y)+smoothstep(50.,53.,-tc.y)+.4*(fb(st*5.)-.5)+.09*(N(st*26.)-.5));
 var gravel=textureSample(path,samp,st*.53).rgb;
 var moss=textureSample(meadow,samp,st*.29).rgb;
 var dirt=mix(gravel*vec3f(1.46,1.37,1.36),moss*vec3f(1.18,1.03,.99),.14);
 dirt=mix(dirt,textureSample(stone,samp,st*.78).rgb,.37);var col=mix(dirt,vec3f(.19,.32,.065)*(.53+moss.g),amount);
 var n=normalize(nrm);if(n.y<0.){n=-n;}
 let grassTone=fb(st*.19+fb(st*.72));
 let meadowColor=mix(vec3f(.09,.24,.061),vec3f(.41,.51,.115),smoothstep(.24,.84,grassTone));
 let meadowMix=smoothstep(4.,10.,abs(tc.x))+smoothstep(135.,144.,tc.y)+smoothstep(44.,56.,-tc.y);
 col=mix(col,meadowColor*(.64+.55*moss.g)*(.62+.69*fb(st*1.83)),amount*min(1.,meadowMix));
 let cliff=smoothstep(.21,.67,1.-n.y)*smoothstep(136.,141.,tc.y);
 let face=textureSample(stone,samp,vec2f(pos.z*.32+pos.x*.16,pos.y*.33)).rgb;
 col=mix(col,face*vec3f(.68,.62,.54),cliff);
 var bump=vec2f(dpdx(gravel.r),dpdy(gravel.r))*1.48;
 n+=vec3f(bump.x,0.,bump.y);
 let grain=textureSample(meadow,samp,st*.89).rgb;
 let wild=amount*min(1.,meadowMix)*(1.-cliff);
 col=mix(col,meadowColor*(.60+grain.g*.92)*(.52+fb(st*2.9))+.095*gravel,wild*.68);
 let distant=smoothstep(24.,48.,distance(pos,eye))*amount;
 let grass=meadowColor*(.46+.83*fb(st*.66))*(.67+.58*moss.g);
 let surface=lighting(night,mix(.127+.804*visibilityHere,visibilityHere,night),axis,col,n,1.-.22*amount+.16*wild);
 return mix(surface,mix(grass,vec3f(.046,.107,.16)*(.56+.76*grassTone),night),.73*distant*(1.-cliff));
`
export const rock=`
 var n=-normalize(nrm);
 var w=pow(abs(n),vec3f(4));w/=dot(w,vec3f(1));
 var p=pos*.48;
 var albedo=textureSample(stone,samp,p.xz).rgb*w.y+textureSample(stone,samp,p.zy).rgb*w.x+textureSample(stone,samp,p.xy).rgb*w.z;
 albedo*=.76+.22*tc.x;
 albedo*=mix(vec3f(.76,.83,.95),vec3f(1.12,1.07,.96),tc.x);
 var bump=vec2f(dpdx(albedo.g),dpdy(albedo.g))*1.7;
 n+=vec3f(bump,0.);
 return lighting(night,visibilityHere,axis,albedo,n,.67+.33*smoothstep(-.21,.44,tc.y));
`
export const blades=`
 var t=tc.y;
 var l=max(0.,dot(rgt,normalize(nrm)));
 var bladeVis=mix(.128+.794*visibilityHere,visibilityHere,night);
 var hue=smoothstep(.13,.9,tc.x);
 var blade=mix(vec3f(.074,.255,.119),vec3f(.52,.69,.17),hue);
 blade=mix(blade,vec3f(.92,.85,.35),smoothstep(.84,1.14,tc.x)*t);
 blade*=.34+.46*smoothstep(.04,.63,t)+.25*t;
 var day=blade*(vec3f(.42,.58,.71)+vec3f(.88,.73,.37)*bladeVis*(.8+.28*l))+.055*t*t*vec3f(1.,1.,.46)*bladeVis;
 var dark=mix(vec3f(.016,.042,.057),vec3f(.056,.215,.25),.68*hue+.32*l)*(.3+.74*t);
 dark+=vec3f(.155,.266,.39)*bladeVis*t*t*(.34+.66*hue);
 return mix(day,dark,night);
`
export const flowers=`
 let col=select(select(vec3f(1.,1.,.98),vec3f(.51,.51,1.),tc.x<.48),vec3f(1.,.85,.32),tc.x<.23);
 return lighting(night,visibilityHere,axis,mix(vec3f(1.,.59,.09),col,smoothstep(.16,.34,tc.y)),vec3f(0,1,0),.98);
`
export const schist=`
 let n=normalize(nrm);
 var w=pow(abs(n),vec3f(4));w/=dot(w,vec3f(1));
 let p=pos*.34;
 let stoneCol=textureSample(stone,samp,p.xz).rgb*w.y+textureSample(stone,samp,p.zy).rgb*w.x+textureSample(stone,samp,p.xy).rgb*w.z;
 let bedding=pos.y*.94+dot(pos.xz,vec2f(.145,-.076))+.23*fb(pos.xz*1.7+pos.y);
 let groove=abs(fract(bedding*1.74)-.5);
 let split=.66+.34*smoothstep(.01,.07,groove);
 let cool=mix(vec3f(.56,.61,.68),vec3f(1.13,1.07,.97),tc.x);
 var albedo=stoneCol*cool*split*(.61+.39*fb(vec2f(bedding*5.,pos.z*.55)));
 let cap=smoothstep(.57,.9,n.y)*smoothstep(.41,.69,fb(pos.xz*1.67));
 albedo=mix(albedo,albedo*vec3f(.83,.94,.41),cap);
 return lighting(night,visibilityHere,axis,albedo,n,.57+.43*smoothstep(.18,.93,tc.y));
`
