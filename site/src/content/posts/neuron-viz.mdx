---
title: How neurons actually look
slug: neuron_viz
excerpt: Visualizing detailed neuron reconstructions in Python
date: 2020-01-14
teaser: /assets/posts/morph_viz/morph_layerwise.png
categories: [Neuroscience]
tags: [Neuroscience, Visualization, Python]
---

We have all seen those pictures in the high school biology book: the cells in the nervous system, **neurons**. Here I have shared some code snippets to visualize neurons (pulled from open source data) in their full glory.

Allen Institute for Brain Science shares a treasure trove of neuroscience related data with the community as well as the software support to access the data with Python. To get a feel of the different data modalities please visit [here](https://portal.brain-map.org/). The data I am going to work with here is part of the [Cell Types Database](http://celltypes.brain-map.org/). The neuron morphologies are digitally reconstructed from the images of mouse/human brain tissue slices and saved as .swc files. Please go [here](http://www.neuronland.org/NLMorphologyConverter/MorphologyFormats/SWC/Spec.html) for a primer on the .swc format to understand how the measurements for the different sections of the neuron tree are saved.

## Use AllenSDK to pull morphologies

We are going to use `CellTypesCache()` from the allensdk module to send a GET request for cell id 479225052. This particular cell comes from layer 5 of mouse visual cortex. For an overview of the physiology, morphology, metadata and all available computational models of this cell go [here](http://celltypes.brain-map.org/mouse/experiment/electrophysiology/479225052).

```py
from allensdk.core.cell_types_cache import CellTypesCache
def get_morph_path(cell_id,save_filename=None):
    morph_path = save_filename or '%s.swc'%cell_id
    ctc = CellTypesCache()
    ctc.get_reconstruction(int(cell_id),file_name=morph_path)
    return morph_path

cell_id = '479225052'
morph_path = get_morph_path(cell_id)
```

## NeuroM

[NeuroM](https://github.com/BlueBrain/NeuroM) is an open source tool from Blue Brain Project to analyze digitally reconstructed morphology. It comes with a visualization API which loads files with extensions .swc/.h5/.asc.

```py
import neurom.viewer
import matplotlib.pyplot as plt
fig,ax = neurom.viewer.draw(neurom.load_neuron(morph_path))
ax.grid(False)
ax.set_title('')
plt.show()
```

![2D NeuroM rendering of the layer 5 mouse neuron](/assets/posts/morph_viz/morph2D_neurom.png)

## 3D visualization with transformation

As part of a bigger project related to generating detailed biophysical models, I created some visualization tools for the morphologies ([All-active-Workflow on GitHub](https://github.com/AllenInstitute/All-active-Workflow)). The MorphHandler class offers the capability to rotate a neuron in 3D such that the apical trunk is upright. This involves computing the principal component of apical segments of the morphology and rotating the morphology along the axis normal to the plane composed of PC1 and positive z-axis = [0,0,1].

```py
from ateamopt.morph_handler import MorphHandler
from mpl_toolkits.mplot3d import Axes3D
import seaborn as sns
morph_handler = MorphHandler(morph_path)
morph_data,morph_apical,morph_axon,morph_dist_arr = morph_handler.get_morph_coords()
theta,axis_of_rot = morph_handler.calc_rotation_angle(morph_data,morph_apical)
fig = plt.figure()
ax = fig.add_subplot(projection='3d')
ax,_ = morph_handler.draw_morphology(theta,axis_of_rot,reject_axon=False,ax=ax)
```

![3D rendering of the neuron, rotated so the apical trunk is upright](/assets/posts/morph_viz/3D_morph_banner.png)

## Adding synapses and creating an animation

The MorphHandler class offers a basic synapse drawing method. Basically it plots a specified number of synapses randomly on the desired sections.

```py
ax,elev_angle = morph_handler.draw_morphology(theta,axis_of_rot,reject_axon=False,morph_dist_arr=morph_dist_arr,axis_off=True,alpha=.8)
n_syn_apical = 10
ax = morph_handler.add_synapses(morph_apical,n_syn_apical,theta,axis_of_rot,ax,color='k')
plt.show()
```

You can also animate the 3D morphology by rotating the camera angle around the z-axis. With the animation module we can pretty easily do that.

```py
from ateamopt.animation import animation_module
angles = np.linspace(0,360,30)[:-1] # rotate the viewing position
files = animation_module.Animation.make_3Dviews(ax,angles,elevation=elev_angle,prefix='morph_anim/tmprot_')
movie_name = 'morph_movie_synapses.gif'
anim = animation_module.Animation(movie_name)
anim.make_gif(files,delay=20)
```

<div class="pair">
  <img src="/assets/posts/morph_viz/Morph_with_synapses.png" alt="Neuron with ten synapses placed on the apical dendrite" loading="lazy" />
  <img src="/assets/posts/morph_viz/morph_movie_synapses.gif" alt="Animation of the neuron with synapses rotating around its vertical axis" loading="lazy" />
</div>

## 2D visualization

It's straightforward to convert the 3D visualization to 2D within matplotlib. It's as simple as projecting the morphology on the xz or yz plane after rotation.

```py
fig,ax=plt.subplots()
ax = morph_handler.draw_morphology_2D(theta,axis_of_rot,reject_axon=False,ax=ax)
plt.show()
```

![2D projection of the rotated neuron](/assets/posts/morph_viz/2D_morph_banner.png)

## Comparison between mouse and human neuron

It'd be interesting to see how the mouse neuron matches up against a human one. I selected a pyramidal/excitatory cell (id [571735073](http://celltypes.brain-map.org/experiment/electrophysiology/571735073?species=human)) from the Cell Types Database again. This neuron is part of excised epileptic tissue within the middle temporal gyrus of a human subject. As you might expect, human neurons are much bigger than mouse ones. For a scientifically rigorous cross species comparison check out this [work](https://www.nature.com/articles/s41586-019-1506-7) from Allen Institute where the researchers look at transcriptomically homologous regions in mouse and human brain.

```py
human_cell_id,mouse_cell_id = '571735073','479225052'
cell_ids = [mouse_cell_id,human_cell_id]
soma_displacement_x = 500
color_dict = {4: 'purple', 3: 'r', 2: 'b', 1 :'k' }
fig,ax = plt.subplots(figsize=(6,10))

for jj,cell_id in enumerate(cell_ids):
    morph_path = get_morph_path(cell_id)
    morph_handler = MorphHandler(morph_path)
    morph_data,morph_apical,morph_axon,morph_dist_arr = morph_handler.get_morph_coords()
    soma_loc = np.array([jj*soma_displacement_x, 0])

    # Rotate morphology to appear upright
    theta,axis_of_rot = morph_handler.calc_rotation_angle(morph_data,morph_apical)
    ax = morph_handler.draw_morphology_2D(theta,axis_of_rot,soma_loc=soma_loc,color_dict=color_dict,morph_dist_arr=morph_dist_arr,ax=ax,lw=1.2,reject_axon=True)

ax.set_xlabel('$\mu m$')
ax.set_ylabel('$\mu m$')
ax.text(150,300,'Mouse',rotation='vertical',fontsize=14)
ax.text(650,600,'Human',rotation='vertical',fontsize=14)
ax.grid(False)
sns.despine(ax=ax)
ax.grid(False)
plt.show()
```

![Mouse and human pyramidal neurons drawn side by side at the same scale](/assets/posts/morph_viz/mouse_vs_human.png)

## Placing neurons along the mouse cortical depth

From the average depth of each layer we can place the neurons according to their normalized depth (0 corresponds to pia and 1 to white matter). The normalized depth is part of the metadata within the Allen Cell Types Database. For a variety of cell types (in a Cre-line sense) we iterate through the neurons and plot them in their respective layers.

![Neurons of several Cre lines placed at their normalized depth across cortical layers](/assets/posts/morph_viz/morph_layerwise.png)

The entire notebook is shared [here](https://github.com/anirban6908/anirban6908.github.io/blob/master/assets/codes/morph_viz/All_things_morphology.ipynb).
