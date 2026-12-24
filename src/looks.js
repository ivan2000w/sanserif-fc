// Hair, skin and kit palette, with artistic proportions.
const fittings=[
 ['crop',0xdc9776,0x4c3627,1.01,1.05,1,.8],
 ['sweep',0xcb9577,0x15110f,1,1,2,.8],
 ['longband',0xd9a68b,0x35241c,1.04,1.05,2,.8],
 ['waves',0xd9a588,0x4b2f20,1.01,1.02,2,.8],
 ['crew',0xd7a38a,0x5a3d2b,1,1,0,.8],
 ['capbun',0xbb8568,0x17120f,.99,1.01,2,.8],
 ['knot',0xcd9678,0x4c382c,1.02,1,.5,.8],
 ['quiff',0xd59975,0x2a211c,1.02,1.06,2,.8],
 ['locs',0x6e4836,0x211713,.98,1.04,1,.8],
 ['band',0xd09a7b,0x6d4a33,1.03,.97,0,.8],
 ['fringe',0xd8a68a,0x8e5c39,.99,.96,.4,.8],
 ['curls',0xe99f75,0x3f2a1f,1,1.05,.5,.8],
 ['buzz',0xab795b,0x1d1714,1.02,1,1,.8],
 ['curls',0xd6a588,0x2a1f1b,.995,1.05,2,.8],
 ['bare',0xc79376,0x2a1f1a,.99,1.06,2,.8],
 ['short',0xc88a6b,0x2c211c,1,.98,1.5,.8],
 ['waves',0xd69d80,0x3a2c24,1.01,1.04,2,.8],
 ['crop',0xcb9273,0x231b18,1,1.08,2,.8],
 ['part',0xd69f80,0x1d1714,1,.99,1,.8],
 ['crop',0xca8a69,0x3a211a,1.02,1.01,2,.8],
 ['band',0xd99f80,0xa0713f,1,1,.5,.8],
 ['crop',0xd79c82,0x3e3027,1.04,1.09,2,.8],
 ['waves',0xd99c7e,0x4d3626,1.03,.97,.55,.8],
 ['crew',0xd99f82,0x6b492f,1,1.09,2,.8],
 ['fringe',0xd4a083,0x3d2b20,1.03,.96,.6,.8],
 ['visor',0xd79f86,0x5d3f2c,1,1.12,2,.8],
 ['bare',0xdcab8a,0x6a4c38,.985,.98,.4,.8],
 ['sweep',0xc27f68,0x2f2c2b,1.015,1.02,.6,.8],
 ['waves',0xdfa588,0x9a6532,1,.96,0,.8],
 ['coils',0x62412f,0x0d0a09,1.045,1.06,.7,.8],
 ['braids',0xaf7049,0x1a1411,.99,1,.4,.8],
 ['sweep',0xd19a7a,0x231a16,1.025,1.04,1.8,.8]
]
// Players with hair of strands and detailed skin, on arms and legs too. Their
// head file says the same.
const fine=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31]
export const looks=fittings.map(([cut,skin,hair,height,width,beard,neck],id)=>
 ({cut,skin,hair,height,width,beard,neck,id,fine:fine.includes(id)}))
