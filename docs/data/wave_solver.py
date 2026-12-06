"""Reproduce figures and checks: python3 solve.py. Requires numpy, matplotlib."""
from pathlib import Path
import json
import numpy as np

OUT = Path(__file__).resolve().parent
G, R1, R2, H1, H2 = 9.81, 1020., 1025., 20., 80.

def frequency(k, r2=R2, h1=H1, h2=H2, *, r1=R1):
    k = np.asarray(k, dtype=float)
    positive = np.abs(k)
    safe = np.where(positive > 0, positive, 1.)
    mass = (r1 / np.tanh(safe*h1) + r2 / np.tanh(safe*h2))/safe
    return np.where(positive > 0, np.sqrt(G*(r2-r1)/mass), 0.)

def initial_packet(x):
    return .5*np.exp(.5)*(x/120)*np.exp(-.5*(x/120)**2), np.zeros_like(x)

def solve(length, nodes, times, initial=None, *, r1=R1, r2=R2, h1=H1, h2=H2):
    x = np.arange(nodes)*length/nodes-length/2
    k = 2*np.pi*np.fft.fftfreq(nodes, d=length/nodes)
    w = frequency(k, r2, h1, h2, r1=r1)
    eta, velocity = (initial_packet if initial is None else initial)(x)
    eta = eta-eta.mean()
    velocity = velocity-velocity.mean()
    a, b = np.fft.fft(eta)/nodes, np.fft.fft(velocity)/nodes
    phase = np.asarray(times)[:,None]*w
    sinc = np.sinc(phase/np.pi)*np.asarray(times)[:,None]
    modes = a*np.cos(phase)+b*sinc
    rates = -a*w*np.sin(phase)+b*np.cos(phase)
    displacement = np.fft.ifft(modes*nodes, axis=1).real
    mask = w>0
    mass = G*(r2-r1)/w[mask]**2
    energy = length/2*np.sum(mass*abs(rates[:,mask])**2+
                            G*(r2-r1)*abs(modes[:,mask])**2, axis=1)
    return x, displacement, energy

def visualization_json(r1=R1, r2=R2, h1=H1, h2=H2):
    """Return display frames for one scenario, using the coursework solver."""
    if not (1000 <= r1 < r2 <= 1050 and 5 <= h1 <= 120 and 5 <= h2 <= 120):
        raise ValueError("Invalid layer densities or thicknesses")
    duration, step = 1800, 5
    display_x = np.linspace(-2400, 2400, 401)
    times = np.arange(0, duration + step, step)
    frames = []
    # Limit temporary FFT arrays in the browser's Python runtime.
    for offset in range(0, len(times), 32):
        x, displacement, _ = solve(16000, 4096, times[offset:offset + 32],
                                   r1=r1, r2=r2, h1=h1, h2=h2)
        frames.extend(np.interp(display_x, x, frame).round(5).tolist()
                      for frame in displacement)
    return json.dumps({
        "distanceMinM": int(display_x[0]),
        "distanceMaxM": int(display_x[-1]),
        "durationS": duration,
        "timeStepS": step,
        "upperLayer": {"densityKgM3": r1, "depthM": h1},
        "lowerLayer": {"densityKgM3": r2, "depthM": h2},
        "frames": frames,
    }, separators=(",", ":"), allow_nan=False)

def main():
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    def save(name):
        plt.tight_layout()
        plt.savefig(OUT / (name+".pdf"))
        plt.close()

    plt.rcParams.update({"font.family":"DejaVu Sans", "font.size":10,
                         "axes.spines.top":False,"axes.spines.right":False})
    times = np.linspace(0,1800,181)
    x, eta, energy = solve(16000,4096,times)
    fig, axes = plt.subplots(2,1,figsize=(7,5))
    for t in (0,600,1200,1800):
        axes[0].plot(x,eta[t//10],label=f"{t//60} мин")
    axes[0].set(xlim=(-2400,2400),ylabel="Смещение, м")
    axes[0].legend(ncol=4)
    mask=abs(x)<2400
    im=axes[1].pcolormesh(x[mask],times/60,eta[:,mask],cmap="RdBu_r",
                          vmin=-.5,vmax=.5,shading="auto")
    axes[1].set(xlabel="Координата, м",ylabel="Время, мин")
    fig.colorbar(im,ax=axes[1],label="м")
    save("packet")
    k=np.linspace(.00001,.08,800)
    w=frequency(k)
    fig,axes=plt.subplots(1,2,figsize=(7,2.7))
    axes[0].plot(k,w); axes[0].set(xlabel="k, 1/м",ylabel="ω, 1/с")
    axes[1].plot(k,w/k,label="Фазовая")
    axes[1].plot(k,np.gradient(w,k),label="Групповая")
    axes[1].set(xlabel="k, 1/м",ylabel="Скорость, м/с");axes[1].legend()
    save("dispersion")
    k0=2*np.pi/400; w0=float(frequency(k0))
    fig,axes=plt.subplots(1,2,figsize=(7,2.7))
    delta=np.linspace(1,10,100); depths=np.linspace(5,95,181)
    axes[0].plot(delta,frequency(k0,r2=R1+delta)/k0)
    speed=frequency(k0,h1=depths,h2=100-depths)/k0
    axes[1].plot(depths,speed)
    axes[0].set(xlabel="Разность плотностей, кг/м³",ylabel="Фазовая скорость, м/с")
    axes[1].set(xlabel="Глубина верхнего слоя, м",ylabel="Фазовая скорость, м/с")
    save("parameters")
    initial=lambda x:(.5*np.cos(k0*x),.5*w0*np.sin(k0*x))
    xx,yy,_=solve(1600,256,[0,np.pi/(2*w0)],initial)
    exact=.5*np.cos(k0*xx-np.pi/2)
    plt.figure(figsize=(7,2.5))
    plt.plot(xx,yy[0],label="t = 0")
    plt.plot(xx,yy[1],label="t = T/4");plt.xlim(-400,400)
    plt.xlabel("Координата, м");plt.ylabel("Смещение, м");plt.legend()
    save("mode")
    errors=[]
    for n in (128,256,512,1024):
        xc,yc,_=solve(16000,n,[1800])
        reference=eta[-1,::4096//n]
        errors.append([n,float(np.linalg.norm(yc[0]-reference)/np.linalg.norm(reference))])
    _,extended,_=solve(32000,8192,[1800])
    domain=float(np.linalg.norm(extended[0,2048:6144]-eta[-1])/np.linalg.norm(eta[-1]))
    result={"period_s":2*np.pi/w0,"phase_speed":w0/k0,
            "mode_error_m":float(np.max(abs(yy[1]-exact))),
            "energy_relative_drift":float(np.max(abs(energy/energy[0]-1))),
            "max_mean_m":float(np.max(abs(eta.mean(axis=1)))),
            "grid_errors":errors,"domain_error":domain,
            "max_speed_depth_m":float(depths[np.argmax(speed)]),
            "energy_J_per_m":float(energy[0])}
    (OUT/"results.json").write_text(json.dumps(result,indent=2))
    print(json.dumps(result,indent=2))

if __name__=="__main__":
    main()
