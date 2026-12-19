"""Match additional city blocks to the licensed survey coordinate frame."""
import xml.etree.ElementTree as ET
from pathlib import Path
import math
import os
import numpy as np
import pyproj
from shapely import Polygon,box,contains_xy,LineString
from shapely.ops import polygonize,unary_union

root=Path(__file__).resolve().parents[2]
source=Path(os.environ.get("WALK_SURVEY",root.parent/"source"/"edin"/"survey"))
pyproj.datadir.append_data_dir(str(source))
project=pyproj.Transformer.from_crs(4326,27700,always_xy=True)
east,north=project.transform(-3.19205,55.95248)
e,n=project.transform(-3.19205,55.95258)
angle=math.radians(165.35)+math.atan2(e-east,n-north)
s,c=math.sin(angle),math.cos(angle)
ds,dt=(np.load(source/("nt27se_50cm_"+name+"_phase5.npy"),mmap_mode='r') for name in ('dsm','dtm'))
def sample(x,y,data=ds):
 row=np.clip(np.floor((674200-(north-s*x+c*y))*2).astype(int),0,data.shape[0]-1)
 col=np.clip(np.floor((east+c*x+s*y-325400)*2).astype(int),0,data.shape[1]-1)
 return data[row,col]
def measure(g):
 x,y,w,h=g.bounds
 X,Y=np.meshgrid(np.arange(x,w,.55),np.arange(y,h,.55))
 mask=contains_xy(g.buffer(-.48),X,Y)
 if mask.sum()<12:mask=contains_xy(g,X,Y)
 terrain=sample(X[mask],Y[mask],dt)
 roofs=sample(X[mask],Y[mask],ds)
 if not len(roofs):return [0,0,0]
 base=np.quantile(terrain,.19)
 wall,top=np.quantile(roofs,[.279,.941])
 if top<base+3.6:return [0,0,0]
 eave=max(base+3.12,min(top-.71,wall-.458))
 return [round(float(a),2) for a in (base,eave,min(top,eave+6.89))]
def all_buildings(bounds):
 town=ET.parse(source/'town.osm').getroot()
 nodes=list(town.iterfind('node'))
 x,y=project.transform(*np.array([[float(node.get('lon')),float(node.get('lat'))] for node in nodes]).T)
 x-=east;y-=north
 coords={node.get('id'):pt for node,pt in zip(nodes,np.stack([c*x-s*y,s*x+c*y],axis=-1))}
 ways={}
 shapes={}
 def tags(el):return {t.get('k'):t.get('v') for t in el.iterfind('tag')}
 for w in town.iterfind('way'):
  key=w.get('id')
  path=[coords[n.get('ref')] for n in w.iterfind('nd') if n.get('ref') in coords]
  ways[key]=path
  if len(path)<4 or path[0] is not path[-1]:continue
  info=tags(w)
  if info.get('building','no') in ('no','roof','bridge'):continue
  shape=Polygon(path)
  if shape.intersects(bounds):shapes[key]=(shape,info)
 for r in town.iterfind('relation'):
  tag=tags(r)
  if tag.get('building','no') in ('no','roof','bridge') or tag.get('type')!='multipolygon':continue
  members=[el for el in r.iterfind('member') if el.get('type')=='way' and len(ways.get(el.get('ref'),[]))>1]
  pieces=lambda k: list(polygonize([LineString(ways[m.get('ref')]) for m in members if m.get('role')==k]))
  interiors=unary_union(pieces('inner'))
  for j,outer in enumerate(pieces('outer')):
   if not outer.intersects(bounds):continue
   for el in members:shapes.pop(el.get('ref'),None)
   shapes['r'+r.get('id')+'-'+str(j)]=(outer.difference(interiors),tag)
 for key,(g,tag) in shapes.items():
  if not g.is_valid:g=g.buffer(0)
  if g.geom_type=='Polygon' and g.area>15:
   yield key,g,tag,measure(g)
def export():
 import json
 from shapely.geometry.polygon import orient
 from scipy.spatial import cKDTree
 # Suppress additional buildings where roofs or detailed upper façades
 # already exist in the base survey. Preserve the existing public square.
 scene=root/'walk'/'scene'
 roofline=[]
 for part in json.loads((scene/'city.json').read_text())['parts']:
  data=np.memmap(scene/part['name'],dtype='<f4',mode='r')
  cursor=0
  for n,tag,*_ in part['groups']:
   if tag in ('stone','blocks','roof','kirk','plaster','rubble'):
    p=data[cursor:cursor+3*n].reshape(-1,3)
    p=p[(p[:,0]<165)&(p[:,1]>220)]
    high=p[p[:,2]>sample(*p[:,:2].T,dt)+5.22,:2]
    if len(high):roofline.append((high*2).round()*.5)
   cursor+=11*n
 tree=cKDTree(np.unique(np.concatenate(roofline),axis=0))
 centre=box(-44,294,60,348)
 # Follow the street beyond the radial cut so the next crossroads and
 # roofs below North Bridge still occlude one another down the slope.
 continuation=box(-424,297,-158,345)
 area=centre.buffer(235).union(continuation)
 rows=[]
 for key,g,props,(base,wall,top) in all_buildings(area):
  if top==0 or g.intersects(centre) or g.area<32:continue
  points=np.array(g.exterior.coords)
  d,_=tree.query(points,distance_upper_bound=1.735)
  if np.isfinite(d).mean()>.21:continue
  dist=g.distance(centre)
  if not g.intersects(continuation):
   if dist>169 and g.area<138:continue
   if dist>85 and g.area<65:continue
  # Keep the survey outline at street level and simplify the distant silhouette.
  projected=orient(g.simplify(.187 if dist<67 else .527,preserve_topology=True))
  edge=np.array(projected.exterior.coords)[:-1].round(2)
  if len(edge)<3:continue
  rows.append(dict(osm=key,floor=base,eaves=wall,ridge=top,edge=edge.ravel().tolist()))
 dest=scene/'surroundings.json'
 dest.write_text(json.dumps(rows,separators=(',',':')))
 print('Wrote',len(rows),'additional footprints',sum(len(r['edge'])//2 for r in rows),'corners')

if __name__=='__main__':
 export()
