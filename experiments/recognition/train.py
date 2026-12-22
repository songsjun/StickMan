import torch,torch.nn as nn,torch.nn.functional as F,numpy as np,base64,json,time
torch.manual_seed(0);torch.set_num_threads(2)
L=lambda n:(torch.from_numpy(np.fromfile(n+'.img',np.uint8).reshape(-1,1,48,48)),torch.from_numpy(np.fromfile(n+'.lab',np.uint8)).long())
X,Y=L('tr');A,B=L('te')
net=nn.Sequential(nn.Conv2d(1,12,5,2,2),nn.ReLU(),nn.Conv2d(12,24,3,2,1),nn.ReLU(),nn.Conv2d(24,40,3,2,1),nn.ReLU(),nn.Conv2d(40,48,3,2,1),nn.ReLU(),nn.Flatten(),nn.Dropout(.15),nn.Linear(432,64),nn.ReLU(),nn.Linear(64,5))
E=9;bs=128;o=torch.optim.AdamW(net.parameters(),3e-3,weight_decay=1e-3);sc=torch.optim.lr_scheduler.OneCycleLR(o,4e-3,E*(len(X)//bs))
for e in range(E):
  t=time.time();net.train();p=torch.randperm(len(X))
  for i in range(len(X)//bs):
    j=p[i*bs:i*bs+bs];l=F.cross_entropy(net(X[j].float()/255),Y[j],label_smoothing=.03);o.zero_grad();l.backward();o.step();sc.step()
  net.eval()
  with torch.no_grad():P=F.softmax(net(A.float()/255),1)
  print(e,round((P.argmax(1)==B).float().mean().item(),4),round(time.time()-t,1),flush=True)
for th in(0,.6,.7):
  c,q=P.max(1);q=q.clone();q[c<th]=4
  print(th);print(np.array([[round(((q==j)&(B==i)).sum().item()/(B==i).sum().item(),3) for j in range(5)] for i in range(5)]))
out=[]
for m in net:
  if isinstance(m,(nn.Conv2d,nn.Linear)):
    w=m.weight.data;s=w.abs().max().item()/127
    out.append(dict(s=s,sh=list(w.shape),w=base64.b64encode((w/s).round().to(torch.int8).numpy().tobytes()).decode(),b=[round(v,5) for v in m.bias.tolist()]))
open('model.json','w').write(json.dumps(out,separators=(',',':')))
J,_=L('js')
with torch.no_grad():np.savetxt('js.ref',F.softmax(net(J.float()/255),1).numpy())
