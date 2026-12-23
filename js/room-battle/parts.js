// Which body part is under the reticle (the centre of the frame)?
// Landmark numbers follow MediaPipe Pose: 7/8 ears, 11/12 shoulders, 13-16 arms, 23/24 hips, 25-28 legs.
function bodyPart(landmarks,width,height){
 const at=i=>({x:landmarks[i].x*width-width/2,y:landmarks[i].y*height-height/2})
 const middle=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
 // Distance from the reticle, which sits at 0,0, to the line between two joints.
 const distance=(a,b)=>{
   const dx=b.x-a.x,dy=b.y-a.y
   const t=Math.max(0,Math.min(1,-(a.x*dx+a.y*dy)/(dx*dx+dy*dy||1)))
   return Math.hypot(a.x+dx*t,a.y+dy*t)
 }
 // Head: past the chin along the neck, and close to that axis so raised arms do not count.
 const neck=middle(at(11),at(12)),ears=middle(at(7),at(8))
 const nx=ears.x-neck.x,ny=ears.y-neck.y,size=Math.hypot(nx,ny)||1
 const along=-(neck.x*nx+neck.y*ny)/size**2
 const aside=Math.abs(neck.x*ny-neck.y*nx)/size**2
 if(along>.5&&aside<.65)return 'head'
 // Inside the torso always counts as body, so holding a phone in front is no shield.
 const torso=[at(11),at(12),at(24),at(23)]
 const edges=torso.map((a,i)=>[a,torso[(i+1)%4]])
 let inside=false
 for(const [a,b] of edges)
   if((a.y>0)!==(b.y>0)&&a.x-a.y*(b.x-a.x)/(b.y-a.y)>0)inside=!inside
 if(inside)return 'body'
 const bones=[[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]]
 const limb=Math.min(...bones.map(([a,b])=>distance(at(a),at(b))))
 const body=Math.min(...edges.map(([a,b])=>distance(a,b)))
 return limb<body?'limb':'body'
}
if(typeof module!=='undefined')module.exports={bodyPart}
