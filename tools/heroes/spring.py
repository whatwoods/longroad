"""以 M2b2 的网格、置换减面与量化管线制作共用的矿物池岸。"""
import sys
from pathlib import Path
from math import sin, cos, pi
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
import build as b

def shore(a):
    return 1 + .11*sin(3*a+.6) + .085*cos(5*a) + .045*sin(9*a)

def bank(u, v):
    a = u*2*pi
    r = shore(a)*(.92 + .70*v)
    return 5*r*cos(a), -.64 + .71*sin(v*pi*.84) + v*.12 + .08*sin(7*a)*v, 3.8*r*sin(a)

b.bake_rect = False
b.grid(72, 10, bank, 49, .09, .69)
b.grid(72, 5, lambda u,v: (5*shore(2*pi*u)*cos(2*pi*u)*v, -.38, 3.8*shore(2*pi*u)*sin(2*pi*u)*v), 48)
for i in range(32):
    a = b.rng.choice([.56,2.85,4.63]) + b.rng.uniform(-.48,.50)
    r = shore(a)*b.rng.uniform(1.06,1.45)
    x,z = 5*r*cos(a),3.8*r*sin(a)
    w = b.rng.uniform(.14,.83)
    b.rings(x,z,[(-.3,w*.8,w*.69,0,0),(.07,w,w*.67,0,0),(.12+w*.42,w*.61,w*.48,.08,-.05)],7,b.ROCK,a)
b.export('spring-basin')
