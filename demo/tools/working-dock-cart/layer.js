import {createTrack,cartPose} from './rig.js';
import {createCartRenderer} from './render.js';

const source=new URL('../../../assets/art/journal-source/home/handmade/working-dock/cart/',import.meta.url);

// The host owns timing. Only normalized progress enters this layer; the
// independent sample's 3.2-second inspection clock is deliberately not used.
export async function createCartLayer(loadImage,bodyOverrides){
  const response=await fetch(new URL('source/model.json',source),{cache:'no-store'});
  if(!response.ok)throw new Error('连续转向小车配置未加载');
  const config=await response.json(),names=['foreground.png',...Object.values(config.materials)];
  const images=await Promise.all(names.map(name=>loadImage(new URL(name,source))));
  const materials=Object.fromEntries(Object.keys(config.materials).map((name,i)=>[name,images[i+1]]));
  Object.assign(config.body,bodyOverrides);
  const track=createTrack(config),render=createCartRenderer(config,materials);
  const layer=Object.assign(document.createElement('canvas'),{width:config.size[0],height:config.size[1]});
  const brush=layer.getContext('2d');
  return {
    resources:{mode:'continuous-steering',bitmaps:images.length,decodedBytes:images.reduce((sum,i)=>sum+i.width*i.height*4,0)},
    draw(context,progress,suspension={}){
      if(progress===null)return null;
      brush.clearRect(0,0,layer.width,layer.height);
      const metrics=render(brush,cartPose(track,config,progress),suspension);
      // Use foreground alpha as an occlusion mask, so original painting pixels
      // cannot overwrite the live arm, water, lighting or UI in the host scene.
      brush.save();brush.globalCompositeOperation='destination-out';brush.drawImage(images[0],0,0);brush.restore();
      context.save();context.globalAlpha*=suspension.opacity??1;context.drawImage(layer,0,0);context.restore();
      return {...metrics,inputProgress:progress};
    },
  };
}
