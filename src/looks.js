// Hair, skin and kit palette, with artistic proportions.
const fittings=[
 ['crop',0xd79a78,0x4c3627,1.01,1.05,1,1.12],
 ['sweep',0xd6a27f,0x15110f,1,1,2,1.08],
 ['longband',0xe6b296,0x35241c,1.04,1.05,2,1.08],
 ['waves',0xe9b99c,0x4b2f20,1.01,1.02,2,1.08],
 ['crew',0xf0c5ad,0x5a3d2b,1,1,0,1.14],
 ['capbun',0xc98d69,0x17120f,.99,1.01,2,1.08],
 ['knot',0xdcab90,0x4c382c,1.02,1,.5,1.02],
 ['quiff',0xd2a07a,0x2a211c,1.02,1.06,2,1.08],
 ['locs',0x7d4e35,0x211713,.98,1.04,1,1.12],
 ['band',0xd9a183,0x6d4a33,1.03,.97,0,1.06],
 ['fringe',0xe4b396,0x8e5c39,.99,.96,.4,1.0],
 ['curls',0xe5a982,0x3f2a1f,1,1.05,.5,1.14],
 ['buzz',0xb97f5b,0x1d1714,1.02,1,1,1.1],
 ['curls',0xe5b496,0x2a1f1b,.995,1.05,2,1.14],
 ['bare',0xcf9a76,0x2a1f1a,.99,1.06,2,1.08],
 ['short',0xcf9271,0x2c211c,1,.98,1.5,1.08],
 ['waves',0xe2b093,0x3a2c24,1.01,1.04,2,1.08],
 ['crop',0xd49f7e,0x231b18,1,1.08,2,1.14],
 ['part',0xdba885,0x1d1714,1,.99,1,1.04],
 ['crop',0xcb8259,0x3a211a,1.02,1.01,2,1.14],
 ['band',0xe6b48f,0xa0713f,1,1,.5,1.02],
 ['crop',0xd9a387,0x3e3027,1.04,1.09,2,1.14],
 ['waves',0xe2ae90,0x4d3626,1.03,.97,.55,1.08],
 ['crew',0xe3a886,0x6b492f,1,1.09,2,1.15],
 ['fringe',0xdda88b,0x3d2b20,1.03,.96,.6,0.98],
 ['visor',0xe0a68b,0x5d3f2c,1,1.12,2,1.14],
 ['bare',0xe3b38a,0x6a4c38,.985,.98,.4,1.0],
 ['sweep',0xc08068,0x2f2c2b,1.015,1.02,.6,1.0],
 ['waves',0xeebb99,0x9a6532,1,.96,0,1.0],
 ['coils',0x5c3a2b,0x0d0a09,1.045,1.06,.7,1.14],
 ['braids',0xb67245,0x1a1411,.99,1,.4,1.08],
 ['sweep',0xd6a283,0x231a16,1.025,1.04,1.8,1.12]
]
// Players with hair of strands and detailed skin, on arms and legs too. Their
// head file says the same.
const fine=[13]
export const looks=fittings.map(([cut,skin,hair,height,width,beard,neck],id)=>
 ({cut,skin,hair,height,width,beard,neck,id,fine:fine.includes(id)}))
