// One frame in flight. Only the result at the reticle leaves this worker.
importScripts('../../js/room-battle/parts.js?v=1')
let model
async function initialize(){
 const {FilesetResolver,PoseLandmarker}=await import('./vision_bundle.mjs')
 const runtime=await FilesetResolver.forVisionTasks(new URL('wasm',location.href).href)
 model=await PoseLandmarker.createFromOptions(runtime,{
   baseOptions:{modelAssetPath:new URL('pose.task',location.href).href,delegate:'CPU'},
   runningMode:'IMAGE',numPoses:2,outputSegmentationMasks:true,
   minPoseDetectionConfidence:.35,minPosePresenceConfidence:.45
 })
 postMessage({ready:true})
}
initialize().catch(e=>postMessage({error:String(e)}))
onmessage=({data:{frame,id,at}})=>{
 try{
   model.detect(frame,result=>{
     const count=result.landmarks.length
     const mask=result.segmentationMasks?.[0]
     let hit=false,part='limb'
     if(count===1&&mask){
       const pixels=mask.getAsFloat32Array()
       const i=Math.floor(mask.height/2)*mask.width+Math.floor(mask.width/2)
       hit=pixels[i]>.65
       if(hit)part=bodyPart(result.landmarks[0],frame.width,frame.height)
     }
     postMessage({id,at,count,hit,part})
   })
 }catch(e){postMessage({error:String(e)})}
 finally{frame.close()}
}
