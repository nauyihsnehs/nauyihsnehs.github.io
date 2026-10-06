## Abstract

Estimating lighting in indoor scenes is particularly challenging due to diverse distribution of light sources and complexity of scene geometry.
Previous methods mainly focused on spatial variability and consistency for a single image or temporal consistency for video sequences.
However, these approaches fail to achieve spatio-temporal consistency in video lighting estimation, which restricts applications such as compositing animated models into videos.
In this paper, we propose STGlight, a lightweight and effective method for spatio-temporally consistent video lighting estimation, where our network processes a stream of LDR RGB-D video frames while maintaining incrementally updated global representations of both geometry and lighting, enabling the prediction of HDR environment maps at arbitrary locations for each frame.
We model indoor lighting with three components: visible light sources providing direct illumination, ambient lighting approximating indirect illumination, and local environment textures producing high-quality specular reflections on glossy objects.
To capture spatial-varying lighting, we represent scene geometry with point clouds, which support efficient spatio-temporal fusion and allow us to handle moderately dynamic scenes.
To ensure temporal consistency, we apply a transformer-based fusion block that propagates lighting features across frames.
Building on this, we further handle dynamic lighting with moving objects or changing light conditions by applying intrinsic decomposition on the point cloud and integrating the decomposed components with a neural fusion module.
Experiments show that our online method can effectively predict lighting for any position within the video stream, while maintaining spatial variability and spatio-temporal consistency.
Code is available at: [https://github.com/nauyihsnehs/STGlight](https://github.com/nauyihsnehs/STGlight).

**Keywords.** lighting estimation, spatio-temporal consistency, virtual object insertion

![Figure 1: For a given video stream, our method rapidly estimates high dynamic range (HDR) environment maps at arbitrary locations](/content/papers/TOG2025/figures/teaser.webp)

**Figure 1.** For a given video stream, our method rapidly estimates high dynamic range (HDR) environment maps at arbitrary locations. We leverage and update global geometric and lighting information to achieve spatio-temporally consistent lighting estimation. The first row depicts input video frames, while the second row illustrates the rendered results of an inserted virtual object. The left panel presents spatio-temporal consistency in typical static scenes, while the right panel demonstrates that our method can be extended to simple dynamic scenes with moving objects or changing lighting.

## 1. Introduction

Lighting estimation aims to predict the overall lighting distribution of a given scene from limited viewpoints.
The predicted lighting can be used in augmented reality (AR) to provide realistic lighting for virtual objects, allowing them to blend seamlessly into real scenes and display realistic shadows and reflections according to the ambient lighting.
For indoor scenes, lighting estimation faces four major challenges:
(1) The complex geometry of indoor scenes and the diverse distribution of light sources make lighting prediction inherently difficult.
(2) Maintaining spatio-temporal consistency is challenging when compositing moving virtual objects into videos.
(3) For objects with smooth surfaces that reflect their surroundings, accurate reconstruction of environmental texture details is necessary to achieve convincing specular effects.
(4) The large number of lighting parameters and network parameters limits the real-time inference.
This paper focuses on the issues of spatio-temporal consistency and real-time lighting estimation.

Lighting estimation based on a single image ([1]) has been widely studied, with some methods extending to stereo images ([2]) or multi-view inputs ([3]), and existing methods can achieve good results under certain conditions or datasets.
Most of these methods focus on lighting variation and consistency in the spatial dimension.
However, when videos are used as input, it is difficult to maintain temporal consistency due to the lack of temporal optimization.
This leads to undesirable rendering artifacts such as flicker and shadow jittering when virtual objects are inserted into videos.
[4] proposed a method for lighting estimation using video sequences, achieving significant improvement in temporal consistency.
However, their method applies only to static scenarios and requires inserted objects to remain fixed in the scene.
If movable objects are inserted in the video, spatial consistency becomes difficult to maintain. Moreover, any variations in lighting within the video will invalidate previously fused lighting information.

To address the above issues, we decompose online lighting estimation by first splitting indoor lighting into simple components and then fusing these lighting components across spatial and temporal dimensions.
We propose a lightweight 3D lighting representation based on hybrid Gaussians, which decomposes lighting into three components: visible light sources represented by 3D Gaussians, ambient lighting modeled with spherical Gaussians, and local environment textures rendered as point clouds (isotropic 3D Gaussians).
Given a video stream, we first detect visible light sources and predict lighting attributes.
When the user specifies an object insertion location, we render local environment textures using given depth maps and camera poses, and subsequently estimate the ambient lighting.

With the obtained lighting components, we can perform spatio-temporal fusion.
In the spatial domain, our neural fusion network addresses occlusion and assigns different weights to each lighting component, resulting in spatial-varying lighting.
In the temporal domain, we preserve global geometric and lighting information and continuously update them as new frames are processed.
To enforce temporal consistency, we adopt a transformer-based temporal fusion module that integrates features from all lighting components.
Specifically, the estimation network maintains a global memory feature along with a short-term memory feature compressed from recent frames.
The lighting feature of the current frame learns from these two features to produce consistent lighting estimation and, in turn, updates the global feature for future frames. Finally, we obtain an environment map with spatio-temporal consistency.

Furthermore, our approach can be extended to dynamic scenes, including moving objects and changing lighting conditions. The flexibility of point clouds allows us to efficiently remove moving objects, while the intrinsic decomposition of the point cloud mitigates the impact of lighting changes on global geometric information.

Benefiting from the simplicity and efficiency of our network design, we achieve 24 fps inference speed on a single NVIDIA RTX 3090, enabling photorealistic lighting for virtual objects in real-time applications such as augmented reality. Fig. 1 demonstrates spatio-temporally consistent lighting results obtained from several input video streams. We insert virtual objects with different materials into the scene and animate their motion within the camera's field of view. Our method provides realistic lighting for the scene based on the object's spatial location.
The advantages of our approach can be observed through rich specular reflections, harmonious color tones, and realistic shadow effects.

The main contributions of this work are as follows:

- Propose a lightweight 3D lighting representation that efficiently models spatially varying lighting and facilitates spatio-temporal fusion.
- Design a spatio-temporally consistent lighting estimation network that performs online updates and queries a global memory of geometry and lighting.
- Develop a point-cloud-based fusion method for dynamic scene lighting, effectively handling both dynamic objects and lighting changes.

## 2. Related Work

Indoor lighting estimation is a classic challenge in computer graphics and vision, aiming to accurately predict and reconstruct indoor light conditions. Accurately estimating lighting significantly enhances the realism in applications such as AR [5] and video effects, playing a vital role in improving user experience and immersion.
Based on the input type, we categorize existing approaches into three groups: single-image, multi-image, and video-sequence inputs.

### 2.1. Single image

Traditional methods based on physical capture [6, 7] or optimization [8, 9, 10, 11, 12] often faced limitations in terms of computational efficiency or the requirement for extensive manual input, hindering their practical applicability in dynamic or complex lighting scenarios.

Subsequently, methods based on deep learning emerged as the dominant approach in indoor lighting estimation.
Several methods [1, 13, 14, 15, 16, 17, 18, 19, 20] directly generate panoramic images to represent scene illumination, or further enhance the dynamic range [21], thereby providing a comprehensive description of the lighting environment. However, most fail to capture spatial variation or maintain spatial consistency.
Other methods based on parametric representations of lighting, like SH [22, 23, 24], SG [25, 26, 27, 28], or wavelets [29, 30], which abstract complex lighting conditions into more manageable models.
However, these methods typically do not generate environmental textures, which makes them unsuitable for rendering highly reflective objects.

There are also methods [31, 32, 33, 34, 35, 36, 37] that combine the aforementioned strategies to achieve more realistic rendering.
As a subtask of inverse rendering, many works [38, 39, 40, 3, 41, 42, 43, 44] integrate the estimation of lighting, materials, and geometry, and considering their interactions,
leads to more accurate lighting estimation.
However, these methods often have complex networks and limited inference speeds, making them less suitable for real-time applications.

### 2.2. Multiple images

Lighthouse [2] proposed a voxel-based lighting representation that addresses the challenges of spatially-coherent lighting, while enabling high-resolution light volumes to render environmental textures and near-field details.
[45] further speed Lighthouse up using voxel octree.
Building on it, [40] employed volumetric spherical Gaussians (VSG) for lighting representation, enabling the volume to encapsulate High Dynamic Range (HDR) lighting.

[3] used VSG to represent outgoing direct light, but with a significantly reduced number of voxels, optimizing the balance between accuracy and computational efficiency.
[4] further advanced this field in video lighting estimation by employing a mix of spherical Gaussian lighting volume (SGLV) and LDR partial panoramas, aiming to reduce computational and storage costs.
Compared to the aforementioned voxel-based lighting representation methods, our hybrid Gaussians offer significant advantages in terms of speed and storage efficiency.

### 2.3. Video sequences

Currently, there are few related works on video-based lighting estimation, and their methods vary significantly.
[46] estimated lighting in video sequences by segmenting videos into scenes with consistent lighting and leveraging inter-frame correlations.
[47] proposed an image-based framework to estimate online the dynamically changing lighting parameters of outdoor video sequences captured by a fixed or pure rotation camera.
[48] automatically recovered scene geometry and lighting from videos using structure-from-motion and multi-view stereo, employing spherical harmonics for environment mapping.
[4] used an RNN-based hybrid network to predict a spherical Gaussian lighting volume (SGLV) with spatial consistency blended with visible details. As more regions are observed, it progressively refines lighting prediction while maintaining temporal consistency.
Compared to these methods, our approach can simultaneously handle moving camera and composited animated virtual objects.

## 3. Methods

Our main task is estimating indoor lighting from video streams.
Compared with single-image lighting estimation, this task is more challenging in two aspects.
First, real-time inference requires a lightweight lighting representation and network.
Second, it is necessary to maintain spatial and temporal consistency of lighting across frames, which demands an illumination representation suitable for temporal fusion.
To this end, we decompose the global lighting and employ lightweight models to estimate different lighting components. We then fuse these components in both the spatial and temporal domains based on point-cloud-based global geometry.
Fig. 2 illustrates the workflow of our method for spatio-temporal consistency in online lighting estimation.

![Figure 2: Overview of our STGlight pipeline](/content/papers/TOG2025/figures/pipeline.webp)

**Figure 2.** Overview of our STGlight pipeline. On the left, we illustrate the prediction of various lighting components. Our approach processes an input RGB-D frame to simultaneously detect and predict visible light sources. Meanwhile, we convert the input into a point cloud representation, which supports local environment texture rendering and ambient lighting estimation. If illumination changes occur, we perform intrinsic decomposition on the point cloud to obtain an albedo point cloud. In the center, we employ either NFNet or NRNet to fuse lighting components across the spatial dimension. On the right, we use a transformer-based temporal fusion block to integrate lighting components from different frames along the temporal dimension.

### 3.1. Hybrid Gaussian Lighting Estimation

We model lighting as a combination of direct and ambient light, rendering textures from known geometry to provide specular reflections.
Fig. 3 illustrates all the components of our proposed lighting representation through an example.

![Figure 3: Our approach for dividing and modeling indoor lighting](/content/papers/TOG2025/figures/lighting_presentation.webp "layout:half")

**Figure 3.** Our approach for dividing and modeling indoor lighting. We represent all visible light sources within the field of view using 3D Gaussian functions, while the lighting from sources outside the field of view is incorporated into the ambient lighting modeled by spherical Gaussians. All scene information captured within the field of view enables the rendering of local environment textures, which provide reflection textures for inserted objects.

#### 3.1.1. Visible light sources reconstruction.

Although the voxel-based spherical Gaussian method [2] offers an efficient 3D lighting representation, it requires substantial computational resources and memory.
Such methods struggle to reconstruct visible light sources because of fixed source numbers and the need to handle unknown illumination.
We explicitly represent and estimate visible light sources separately. When the input image captures light sources, it provides positional information that enables accurate reconstruction of their intensity and reduces the ambiguity inherent in lighting estimation.

In virtual object insertion tasks, the object is usually positioned much closer to the visible light sources than to any obscured sources, leading to the common assumption that the visible source predominantly determines the rendering of inserted objects.
We model each light source using a 3D Gaussian function defined as follows:

$$
G_{3d}(x; \mu, c, \sigma, s) = \frac{c}{\sqrt{|\mu|}} \exp\left(-\frac{1}{2}(x - \mu)^T s^{-2} (x - \mu)\right),
\tag{1}
$$

where $x$ denotes an arbitrary spatial coordinate, $\mu$ represents the center coordinate of the 3D Gaussian, and $c$ corresponds to the color intensity. The matrix $s$ controls scaling, while $\sigma$ governs rotation; together, these matrices modulate the shape and orientation of the Gaussian.

To estimate visible light sources, we design a network VLSNet, comprising an encoder and a multilayer perceptron (MLP), as shown in Fig. 4.
The encoder receives an RGB image and a light source mask as inputs and outputs light source features $\{\mu, \sigma, s, c\}$. The MLP takes the center coordinates of the light source along with its features as input, functioning as a query operation, and outputs a subset of the 3D Gaussian parameters, including rotation, scale, color, and intensity. Once these parameters are obtained, spherical splatting can be performed efficiently at any spatial position to generate an HDR environment map $L_{vls}$.
Note that before network input, we perform light source detection on the RGB image by applying max-pooling downsampling to obtain a low-resolution representation that preserves the original dynamic range.
By thresholding the luminance values, we generate a light source mask, and connected-component analysis yields both the number of light sources and their corresponding center positions and colors. We obtain the initial coordinates of light sources from the depth map, which are then used to guide the network in predicting their accurate positions.

![Figure 4: Visualization of our VLSNet](/content/papers/TOG2025/figures/vlsnet_pipeline.webp "layout:aside")

**Figure 4.** Visualization of our VLSNet. The network consists of an encoder and an MLP. The encoder takes the RGB image and light source mask as input, outputting light source features. The MLP receives the coordinates of the light source center and the light source features, functioning as a query operation, and outputs partial 3D Gaussian parameters (positions, scaling, brightness, color).

#### 3.1.2. Local environment texture sampling.

For modeling unknown lighting in the 3D domain, volumetric representations are commonly employed. However, lighting volume estimation often requires networks with a large number of parameters, such as 3D CNNs. Moreover, in online tasks, it is unclear how many voxels are needed to represent the entire scene, which makes effective estimation challenging.
[4] adopts a fixed volume size for per-frame modeling and incrementally fuses the 2D rendered results, but it applies only to a fixed spatial position, and any change in viewpoint renders the previously fused information unusable.

To address this, we maintain a point-cloud-based global geometry and sample environmental textures corresponding to different spatial locations.
The scene geometry can be reconstructed via high-quality 3D mesh reconstruction [49, 50], which facilitates rendering detailed environmental textures.
However, considering that 3D mesh reconstruction is inherently ill-posed and challenging to scale to dynamic scenes, we thus opt for a more fundamental approach based on point cloud [51] fusion. The global point cloud is incrementally updated with each frame and subsequently downsampled to manage memory consumption.
Fig. 5 provides a detailed comparison of the computational time required to represent geometry using point clouds and meshes.

![Figure 5: Point cloud representation compared with mesh representation](/content/papers/TOG2025/figures/point_cloud_presentation.webp "layout:half")

**Figure 5.** Point cloud representation compared with mesh representation. The point cloud representation is more efficient and flexible, allowing for easy rendering of local environment textures without the need for complex mesh construction. Experiments are conducted on a single NVIDIA RTX 3090.

We note that non-specular objects do not require highly detailed reflective textures, as the computational cost of rendering high-quality environment maps does not correspondingly enhance the realism of insertion results.
Therefore, when the user specifies a position, the point cloud is directly rendered using splatting [52] without further meshing. By adjusting the size of the point cloud in screen space, a local environment texture without visible holes can be achieved.

#### 3.1.3. Ambient lighting estimation.

After obtaining the local environment textures, we proceed to predict the incident lighting at the current position. The ambient lighting $L_{amb}$ is represented using spherical Gaussians (SGs) fixed at predetermined locations, defined by:

$$
L_{amb}(\mathbf{v}; \mathbf{p}, \lambda, w) =\sum^K_{k=1} w_k e^{\lambda_k (\mathbf{v} \cdot \mathbf{p}_k - 1)},
\tag{2}
$$

where $K=64$ denotes the number of SG lobes,
$\mathbf{v} \in \mathbb{S}^2$ is a unit vector for sampling,
$\mathbf{p} \in \mathbb{S}^2$ is the center direction of the lobe,
$\lambda \in \mathbb{R}$ is the bandwidth of the lobe, and $w \in \mathbb{R}^3$ denotes the RGB color of the lobe.

To estimate these SG parameters, we design a network ALNet composed of an encoder and a regression head. The encoder processes the local environment texture input and outputs a feature representation of the environment, from which the regression head directly predicts the spherical Gaussian parameters.
Compared to generative methods, direct regression of spherical Gaussians yields greater stability and requires fewer parameters, thereby mitigating the risk of artifacts.

Note that while our ambient lighting model may include visible light sources, their dynamic ranges differ significantly, making the additional brightness in overlapping regions negligible.

#### 3.1.4. Spatial lighting fusion.

When we directly combine the environment maps corresponding to visible light sources and ambient lighting, noticeable seams appear, and occlusion issues cannot be properly addressed.
Therefore, following a method similar to [4], we employ a neural network for fusion (NFNet), as illustrated in Fig. 6.
Our current lighting components include the visible light source (VLS), ambient lighting (Amb.), and local environment texture (Env.).

![Figure 6: The process of spatial information fusion begins with depth-based pre-filtering of visible light sources](/content/papers/TOG2025/figures/neural_fusion.webp "layout:aside")

**Figure 6.** The process of spatial information fusion begins with depth-based pre-filtering of visible light sources. For static scenes, we apply a neural fusion network (NFNet) to local environment texture (Env.), ambient lighting (Amb.), and visible lighting sources (VLS). For dynamic scenes, we use a neural render network (NRNet) with albedo and depth environment maps as additional inputs.

After the user specifies the insertion coordinates, we first perform splatting rendering on the VLS to obtain both the HDR VLS environment map $L_{\text{vls}}$, and the VLS depth environment map, denoted as $D_{\text{vls}}$.
To handle occlusions, we additionally render the depth map of the environment $D_{\text{env}}$, and exclude any VLS contributions where $D_{\text{vls}} > D_{\text{env}}$.

We then merge the VLS environment map and ambient lighting as the lighting input,
while the environment texture $L_{\text{env}}$ serves as the texture input. These form the two inputs to the neural fusion network.
Our network adopts a U-Net-based [53] encoder-decoder architecture. It takes the concatenated lighting and texture environment maps as input and predicts a single-channel fusion weight map $W \in [0,1]$.
The final fused HDR environment map is computed as:

$$
L = W \cdot (L_{\text{vls}} + L_{\text{amb}} ) + (1 - W) \cdot L_{\text{env}}.
\tag{3}
$$

#### 3.1.5. Loss functions.

For the direct light reconstruction network, training is supervised using a combination of 3DGS parameter loss and per-pixel $L_2$ loss, with the parameter loss incorporating an isotropy constraint to prevent the 3DGS from degenerating into linear artifacts:

$$
\mathcal{L}_{\mathrm{direct}}
=\;\bigl\lVert {G_{3d}} - {G_{3d}}^*\bigr\rVert_2^2
\;+\;\lambda_{\mathrm{iso}}\sum_{j=1}^{J}\bigl(s_j - \bar{s}\bigr)^2
+\;\frac{1}{N}\sum_{i=1}^{N}\bigl\lVert P_i^{vls} - \hat{P}_i^{vls} \bigr\rVert_2^2,
\tag{4}
$$

where $J$ is the number of detected visible light sources, $N$ is the pixel number of the 3D Gaussian splatting result $P^{vls}$.
The ambient lighting estimation network is supervised via per-pixel $L_2$ loss alongside a VGG [54] perceptual loss:

$$
\mathcal{L}_{\mathrm{env}}
=\;\frac{1}{M}\sum_{i=1}^{M}\bigl\lVert E^{amb}_i - \hat{E}^{amb}_i \bigr\rVert_2^2
+\mathcal{L}_{vgg}(E^{amb},\hat{E}^{amb}),
\tag{5}
$$

where $M$ is the pixel number of the ambient environment map $E^{amb}$.
Similarly, the neural fusion network employs both per-pixel $L_2$ loss for supervision:

$$
\mathcal{L}_{\mathrm{render}}
=\;\frac{1}{M}\sum_{i=1}^{M}\bigl\lVert log(E^{fused}_i+1) - log({E}_i+1) \bigr\rVert_2^2,
\tag{6}
$$

where $E^{fused}$ is the spatial fusion result, $E$ is the ground truth HDR environment map.
The overall loss function $\mathcal{L}_{total}$ is formulated as a weighted sum of these individual loss components,

$$
\mathcal{L}_{\mathrm{total}}
=\;
\beta_{\mathrm{direct}}\,
\mathcal{L}_{\mathrm{direct}}
\;+\;
\beta_{\mathrm{env}}\,
\mathcal{L}_{\mathrm{env}}
\;+\;
\beta_{\mathrm{render}}\,
\mathcal{L}_{\mathrm{render}},
\tag{7}
$$

where $\beta$ denotes the corresponding weights assigned to each loss term, we set $\beta_{\mathrm{direct}} = 0.5$, $\beta_{\mathrm{env}} = \beta_{\mathrm{render}} = 1$.

### 3.2. Temporal lighting fusion

After obtaining per-frame lighting estimation by integrating the spatially fused components, we further extend this fusion to the temporal dimension.
With input video sequences providing more perspectives of the scene, our lighting estimation can be increasingly accurate in the following aspects. First, scene geometry information is gradually completed and environmental textures are enriched, which enables more precise estimation of ambient lighting. Second, visible light sources are progressively observed, thereby reducing the inherent ambiguity of lighting estimation.
At the same time, new challenges arise as the predicted lighting at the same spatial position across different frames must remain temporally consistent.

Since our task operates in an online fashion, we have no access to future frames. Thus, each current frame must leverage information from preceding frames as much as possible to predict temporally stable and consistent lighting results. Previous work such as [4] incorporates GRUs for temporal fusion within the network.
However, GRU-based models rely heavily on the previous frame and may suffer from forgetting when camera positions change or the scene is dynamic, as the limited memory capacity makes them prone to bias from novel scene features.

##### Transformer-based fusion block.

Inspired by online depth estimation methods [55], we propose to employ transformer [56] blocks for temporal feature fusion.
We design a Temporal Fusion Block (TFBlock), which takes encoded feature vectors as input and outputs temporally fused features.
Within the block, we maintain both a global feature $\mathbf{F}_g$ and a short-term memory feature $\mathbf{F}_t$ to update the current frame features.
First, we compress the features of the $N_t$ most recent frames $\{\mathbf{F}_{i}\}_{i=t-N+1}^{t}$ into Transient Features (TF) using transformer decoder (TD) blocks:

$$
\mathbf{F}_t = \mathrm{TD}_1\left( \{\mathbf{F}_{i}\}_{i=t-N+1}^{t} \right).
\tag{8}
$$

Next, the current feature $\mathbf{F}_c$ attends to the global feature $\mathbf{F}_g$ via cross-attention, enabling global context integration. Then, the globally-enhanced feature $\tilde{\mathbf{F}}_c$ interacts with the transient feature $\mathbf{F}_t$ to inject short-term memory, and obtain the updated $F_c$:

$$
\mathbf{F}_c \leftarrow \mathrm{TD}_3\left( \tilde{\mathbf{F}}_c, \mathbf{F}_t \right),
\tilde{\mathbf{F}}_c = \mathrm{TD}_2\left( \mathbf{F}_c, \mathbf{F}_g \right).
\tag{9}
$$

Finally, the global feature is updated by fusing it with the current refined feature:

$$
\mathbf{F}_g \leftarrow \mathrm{TD}_4\left( \mathbf{F}_g, \hat{\mathbf{F}}_c \right).
\tag{10}
$$

Since $\mathbf{F}_t$ is re-computed at each frame, the design does not require an explicit forgetting mechanism.

We insert the TFBlock in each lighting component estimation network. By integrating both global and short-term memory features, our method achieves smooth transitions across frames and remains adaptable to changes in dynamic lighting conditions.

##### Loss functions.

We introduce temporal consistency losses tailored to different networks.
For VLSNet, we calculate an inter-frame projection loss $\mathcal{L}_{smooth}$.
Specifically, we project the direct lighting parameters from the previous frame to the current camera view, and compute $L_2$ loss between rendering results $R$:

$$
\mathcal{L}_{proj}=\|proj_w(R_i)-proj_w(R_{i-1})\|_2,
\tag{11}
$$

where the function $proj_w(\cdot)$ converts parameters from both frames to the world coordinate system.
For ALNet and NFNet, we compute an $L_2$ loss between adjacent frames:

$$
\mathcal{L}_{\text{smooth}} = \| log(L_i+1) - log(L_{i-1}+1) \|_2^2,
\tag{12}
$$

where $L_i$ denotes the predicted lighting of frames $i$.
For PIDNet, we compute an $L_2$ loss on inter-frame features:

$$
\mathcal{L}_{\text{smooth}} = \| F_i - F_{i+1} \|_2^2,
\tag{13}
$$

where $F$ represents the features extracted from the encoder of PIDNet.

### 3.3. Adapting to Dynamic Scenes

Our current approach achieves spatio-temporal consistency, but it has been discussed only in the context of static scenes. Dynamic scenes introduce new challenges:
moving objects cause inconsistent geometry, while changing lighting invalidates global lighting and geometry.
Since ambient lighting estimation and neural fusion predictions are no longer reused in subsequent frames, handling dynamic scenes is required only for geometry construction and visible-light-source estimation.

We introduce overwrite updating for object movement and temporally consistent intrinsic decomposition for varying lighting, as illustrated in Fig. 7.

![Figure 7: The proposed dynamic scene processing strategies](/content/papers/TOG2025/figures/dynamic_scenes.webp)

**Figure 7.** The proposed dynamic scene processing strategies. On the left, moving objects are addressed by performing pre-cleaning and then updating the global point cloud. On the right, to handle changing lighting, albedo prediction is applied to the point cloud, and both albedo and RGB representations are maintained globally.

#### 3.3.1. Pre-cleaning update.

Regarding global geometric information, we preserve the overall structure by avoiding explicit dynamic detection and instead cleaning the original objects in advance. If we simply replace the existing point cloud with the latest frame, occluded regions will be lost, so we remove moving objects from the global geometry before performing fusion.
By rendering the original depth map with the latest camera pose and comparing it to the input depth map, we identify regions nearer the camera as original object locations.
A search conducted between the new and original depth maps facilitates rapid deletion of the original objects, followed by conventional point cloud fusion.

For fusing visible light sources, only unoccluded sources are removed, while occluded ones are preserved.

#### 3.3.2. Point cloud intrinsic decomposition.

Addressing changes in lighting is more challenging since our method does not predict sources outside the field of view. Therefore, we restrict the scope to visible light sources within the field of view.
If a specific light source within the field of view is not detected for $N_{us}=4$ consecutive frames and is not occluded by dynamic objects, we subsequently remove it from consideration. Nonetheless, any change in the light source leads to a corresponding alteration in the color of the entire scene; otherwise, the estimation of ambient lighting would be erroneous. To mitigate the impact of lighting changes, we incorporate albedo into the point cloud, aiming to minimize the influence of lighting. Subsequently, neural fusion networks and the latest lighting conditions are utilized for neural rendering.

We design an intrinsic decomposition [57] network for point clouds based on PointNet [58]. Given an input RGB point cloud, our network predicts the albedo point cloud as the output.
Given the overhead of albedo estimation and temporal fusion, and the large viewpoint overlap between adjacent frames, these operations run only when visible light sources change.
When the reconstructed light source has been removed, we consider that the lighting has changed. At this stage, the global geometry for the current frame comprises two point cloud subsets: one representing the globally fused albedo point cloud accumulated from prior frames, and the other containing only the current frame’s global RGB point cloud.

Before the next lighting change is detected, the current frame $f_{i}$ is excluded from further albedo estimation and global point cloud fusion. Instead, we initiate a new RGB point cloud fusion process, denoted as $P^{\text{rgb}}_{i}$. When subsequent visible light sources change occurs at frame $f_{i+k}$, we directly perform intrinsic decomposition on the fused RGB point cloud $\hat{P}^{\text{rgb}}_{i:i+k}$, obtaining an albedo point cloud $P^{\alpha}_{t:t+k}$. This albedo point cloud is then integrated into the global albedo point cloud $P^{\alpha}_{\text{global}}$.

Notably, although our approach cannot directly handle lighting changes originating outside the field of view, it can accommodate such variations indirectly by imposing thresholds on brightness and hue changes.

##### Loss functions.

For albedo point cloud prediction, we define

$$
\mathcal{L}_{\mathrm{total}}
= \big\lVert \hat{A} - A \big\rVert_{1}
+ \big\lVert \tfrac{\mathrm{d}\hat{A}}{\mathrm{d}t}
- \tfrac{\mathrm{d}A}{\mathrm{d}t} \big\rVert_{2}^{2}
\tag{14}
$$

where $A(t)$ and $\hat{A}(t)$ are the ground-truth and predicted albedo point cloud.
$\tfrac{\mathrm{d}A}{\mathrm{d}t}$ denotes the 1D derivative of $A$ with respect to $t$.

#### 3.3.3. Spatial lighting rendering.

When lighting changes, we replace the NFNet with a neural rendering network (NRNet).
NRNet contains two decoders: one for rendering lighting and another for predicting fusion weights. Our input still includes the same elements as NFNet, namely $L_{vls}$, $L_{amb}$ and $L_{env}$, along with depth $D_env$ and albedo $L_{alb}$ splatting from $P_{global}^\alpha$.
The output consists of two parts: a rendered lighting environment map and updated fusion weights. We can still obtain the final HDR environment map using Eq. 3.

## 4. Experiments

### 4.1. Dataset

We constructed a novel video lighting estimation dataset for supervising our network training based on Infinigen [59].
Approximately 700 rooms were randomly generated using Infinigen, and for each room, three trajectories were synthesized using the two-body method [60].
Depending on the room size, each trajectory consists of between 720 and 1200 frames.
Multiple uniformly distributed lighting probes were placed randomly within each room to capture HDR environment maps.
For every perspective frame and each lighting probe, we provide the camera pose, ground-truth HDR RGB image, depth map, and albedo image.
To simulate dynamic scenes, we applied small translations and rotations to objects, while changing lighting was emulated by introducing significant variations to light sources.
In total, 18,379 video sequences of 60 contiguous frames were generated across 700 scenes, consisting of 2,756 sequences with changing lighting and 920 sequences with moving objects.
A subset of 100 video sequences from 10 distinct scenes was selected as the test set.

### 4.2. Implementation and training details

Both the VLSNet and ALNet encoders are based on ResNet-18 [61], while PIDNet is constructed using a segmentation pipeline derived from PointNet [58].
We adopt a progressive training strategy.
Initially, each network is trained independently using the full dataset, without the inclusion of the temporal fusion module.
Subsequently, the temporal fusion module is integrated, and training is conducted sequentially on static scenes, dynamic scenes, and dynamic lighting sequences, with each sequence consisting of 4 frames.
Further, the complete network is trained on sequences containing 16 frames.

More specifically, we constructed independent datasets for each lighting component estimation network's standalone training phase.
For ALNet (3.1.3), GT spherical Gaussian parameters are fitting from each HDR environment map of the lighting probes.
We then augment the data by randomly rotating both the HDR environment map and its spherical Gaussian parameters, followed by tone-mapping and random walk masking to generate inputs.
For PIDNet (3.3.2), each RGB image and its corresponding albedo image are converted into a point cloud pair, and the brightness of the RGB images is randomly adjusted for data augmentation. For NFNet (3.1.4), the inputs included not only the HDR environment map used in ALNet, but also the corresponding albedo and depth maps. As no VLS parameter input is required, we crop the GT HDR environment maps based on luminance as input.

Throughout the training process, all ground-truth depth and camera pose data are provided to minimize the impact of auxiliary data errors on lighting estimation. Adam optimizer [62] is used in all training phases with a learning rate of $5 \times 10^{-3}$.
The whole training process could be completed on a single NVIDIA RTX 3090.

### 4.3. Quantitative evaluation

#### 4.3.1. Evaluation on synthetic dataset.

We select 10 groups of static scene sequences from the test set, containing a total of 600 images, to conduct quantitative experiments.
For each frame, we sample two insertion points and ensure that each pair of adjacent frames shares one common insertion point.
We employ metrics including RMSE, scale invariant RMSE (si-RMSE) [63], MS-SSIM, and RGB angular error [16] to compare the rendering results using our estimated environment maps on three spheres with different surface roughness (diffuse, glossy and specular) against the GT.
Additionally, we introduce a Temporal Consistency (TC) metric, which computes the mean $L_1$ distance between prediction results at the same insertion point across adjacent frames:

$$
\mathrm{TC} = \frac{1}{n - 1} \sum_{t=1}^{n-1} \left\| E^p_t - E^p_{t+1} \right\|_1,
\tag{15}
$$

where $E^p_t$ and $E^p_{t+1}$ denote the predicted environment maps for consecutive frames, and $n$ represents the total number of frames.

We select open-source methods [38] and Lighthouse [2] for quantitative comparison. [38] demonstrates state-of-the-art performance in direct lighting prediction, while Lighthouse [2] excels in environment texture estimation.
Lighthouse is provided with ground-truth depth instead of its original stereo input.
As shown in Tab. 1, our method outperforms both baselines across all evaluation metrics, with a particularly strong advantage in temporal consistency, demonstrating the effectiveness of our lighting representation.

**Table 1.** Quantitative comparison results on our test dataset. Each metric is calculated for the rendering results of three different material spheres: D (diffuse), G (glossy), and M (mirror). RGB ang. refers to the RGB angular error. $\uparrow$ indicates the higher the better and $\downarrow$ indicates the lower the better. The best results are marked in bold.

| Methods | RMSE\(\downarrow\) / D | RMSE\(\downarrow\) / G | RMSE\(\downarrow\) / M | si-RMSE\(\downarrow\) / D | si-RMSE\(\downarrow\) / G | si-RMSE\(\downarrow\) / M | MS-SSIM\(\uparrow\) / D | MS-SSIM\(\uparrow\) / G | MS-SSIM\(\uparrow\) / M | RGB ang.$\downarrow$ / D | RGB ang.$\downarrow$ / G | RGB ang.$\downarrow$ / M | TC $\downarrow$ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [38] | 0.309 | 0.322 | 0.354 | 0.144 | 0.136 | 0.162 | 0.793 | 0.612 | 0.483 | 3.91 | 6.47 | 7.65 | 0.501 |
| Lighthouse | 0.311 | 0.338 | 0.369 | 0.123 | 0.131 | 0.149 | 0.866 | 0.634 | 0.506 | 4.68 | 6.36 | 7.84 | 0.684 |
| Ours | **0.258** | **0.261** | **0.269** | **0.093** | **0.111** | **0.119** | **0.882** | **0.648** | **0.558** | **3.37** | **4.92** | **5.68** | **0.412** |

We present the prediction results of the three methods and the insertion results of diffuse and mirror spheres in Fig. 9.
Compared with [38], our method captures 3D lighting more accurately and incorporates local environment textures, enabling better adaptation to different materials and clear advantages in rendering metallic objects.
Compared with Lighthouse, our approach avoids generative processes and relies solely on input images, which provides broader coverage of local textures when objects are close to scene surfaces, leading to more accurate ambient lighting estimation.

![Figure 9: Visualization results of our method compared with Lighthouse 2 and 38 on the synthetic dataset](/content/papers/TOG2025/figures/comparison.webp)

**Figure 9.** Visualization results of our method compared with Lighthouse [2] and [38] on the synthetic dataset. The top left corner of each insertion result shows the environment map predicted by the corresponding method.

In addition, we analyze the impact of visible light sources on prediction results. Following the data split used to train VLSNet, we test on 100 images with visible light sources and 100 without. We compute the si-RMSE of rendered spheres with different roughness under predicted lighting, and we evaluate shadows separately following the shadow displacement error (SDE) [37].
The results in Tab. 2 show that in the presence of visible lighting, our method demonstrates clear advantages, with the realism of the rendered shadows indicating that VLSNet accurately reconstructs direct light sources. In the absence of visible lighting, even when predicting only ambient lighting, our method still achieves performance comparable to [38].

**Table 2.** We evaluate our method under scenarios with and without visible light sources (VLS) and evaluate the rendered shadows using the Shadow Distance Error (SDE) [37].

| Lighting | Methods | si-RMSE\(\downarrow\) / D | si-RMSE\(\downarrow\) / G | si-RMSE\(\downarrow\) / M | MS-SSIM\(\uparrow\) / D | MS-SSIM\(\uparrow\) / G | MS-SSIM\(\uparrow\) / M | SDE\(\downarrow\) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| w/ VLS | [38] | 0.302 | 0.328 | 0.352 | 0.883 | 0.669 | 0.540 | 0.332 |
| w/ VLS | Lighthouse | 0.351 | 0.372 | 0.389 | 0.865 | 0.675 | 0.552 | 0.487 |
| w/ VLS | Ours | **0.221** | **0.243** | **0.269** | **0.919** | **0.702** | **0.585** | **0.291** |
| w/o VLS | [38] | **0.276** | 0.309 | **0.329** | 0.860 | 0.645 | 0.525 | **0.345** |
| w/o VLS | Lighthouse | 0.342 | 0.366 | 0.385 | **0.885** | **0.715** | 0.550 | 0.472 |
| w/o VLS | Ours | 0.283 | **0.305** | **0.329** | 0.864 | 0.672 | **0.574** | 0.348 |

#### 4.3.2. Evaluation on real-world dataset.

We evaluate our method on the Laval Indoor–Spatially Varying dataset [23], which contains only single static images and is used here to evaluate spatial variability and consistency. We convert the provided lighting probes into HDR panoramas and render three types of spheres (diffuse, glossy, and mirror), producing 76 ground-truth sets.
We use depth predicted by Depth Anything V2 [64] as input and compare with [23] and [38] using si-RMSE and RGB angular error. As shown in Tab. 3, our method achieves clear improvements, especially on smooth objects.
Fig. 8 shows visual comparisons with [4]. Our lighting prediction achieves comparable realism, and when depth estimates are accurate, point cloud splatting produces smoother textures than their mesh-based rendering. Our ambient lighting also aligns better with surrounding textures. The advantage is most evident in scenes with strong light sources, where our method reconstructs visible lights more accurately and generates HDR lighting with realistic shadows closer to ground truth.

![Figure 8: Single-view lighting and virtual object insertion on the Laval Indoor-Spatially Varying dataset](/content/papers/TOG2025/figures/garon19.webp)

**Figure 8.** Comparison of single-view lighting prediction for object insertion on [23] dataset. Results of [4] are from their paper.

**Table 3.** Quantitative comparison results on Laval Indoor-Spatially Varying [23] dataset.

| Methods | RMSE\(\downarrow\) / D | RMSE\(\downarrow\) / G | RMSE\(\downarrow\) / M | si-RMSE\(\downarrow\) / D | si-RMSE\(\downarrow\) / G | si-RMSE\(\downarrow\) / M |
| --- | --- | --- | --- | --- | --- | --- |
| [23] | 0.503 | 0.528 | 0.557 | 0.210 | 0.232 | 0.261 |
| [38] | 0.467 | 0.492 | 0.519 | 0.171 | 0.196 | 0.223 |
| Ours | **0.347** | **0.364** | **0.389** | **0.163** | **0.183** | **0.209** |

| Methods | MS-SSIM\(\uparrow\) / D | MS-SSIM\(\uparrow\) / G | MS-SSIM\(\uparrow\) / M | RGB ang.$\downarrow$ / D | RGB ang.$\downarrow$ / G | RGB ang.$\downarrow$ / M |
| --- | --- | --- | --- | --- | --- | --- |
| [23] | 0.861 | 0.642 | 0.525 | 4.82 | 6.05 | 8.43 |
| [38] | **0.884** | 0.656 | 0.539 | 5.12 | 6.35 | 8.76 |
| Ours | 0.875 | **0.702** | **0.588** | **3.43** | **4.68** | **6.05** |

### 4.4. Qualitative evaluation

##### Stationary object insertion

Embedding stationary virtual objects in video sequences effectively evaluates the temporal consistency of lighting estimation. We place objects near planar surfaces to leverage surrounding textures for ambient lighting estimation. Fig.10 shows results on a static indoor office scene of the 7-Scenes dataset [65]. Although no strong direct light is present, bright regions near the windows guide ALNet (Sec. 3.1.3) to infer ambient lighting. A specular object is embedded at a fixed position, and as the viewing angle changes, the local environment map becomes more diverse while the lighting prediction remains stable. The rendered object preserves consistent appearance across frames and displays detailed environmental reflections. Compared with [38], which produces realistic yet low-frequency results with weaker temporal stability, our method integrates both local textures and global lighting, yielding more robust and realistic predictions.

![Figure 10: Visualization results of object insertion at fixed locations on the 7-Scenes dataset](/content/papers/TOG2025/figures/static_results.webp "layout:half")

**Figure 10.** Visualization results of object insertion at fixed locations on the 7-Scenes dataset. The red boxes indicate the initial positions of the objects. The top left corner of each insertion result shows the environment map predicted by the corresponding method.

##### Animated object insertion

Embedding moving virtual objects in video sequences demonstrates the spatial and temporal consistency of lighting estimation. We design a motion trajectory and determine the object’s position in each frame to ensure smooth lighting transitions. Fig. 11 shows results on the 7-Scenes dataset[65], where an animated object with translational motion is embedded. Although no visible light sources exist, the vibrant scene colors provide a good test for texture prediction. The rendered bunny exhibits realistic embedding with consistent lighting across frames. Compared with [38], our method achieves more stable light source location and color tone, and leverages local textures to produce more realistic specular reflections.

![Figure 11: Visualization results of animated object insertion on the 7-Scenes dataset](/content/papers/TOG2025/figures/dynamic_results.webp "layout:half")

**Figure 11.** Visualization results of animated object insertion on the 7-Scenes dataset. The red boxes indicate the initial positions of the objects. The top left corner of each insertion result shows the environment map predicted by the corresponding method.

##### Dynamic scenes.

Our method can be extended to dynamic scenes with objects moving or lighting changing. We present results on synthetic data in Fig. 1 and examples on real-world scenes in Fig. 12. As lighting changes, our method rapidly adapts to the latest RGB environment textures, while the accumulated point cloud is preserved through predicted albedo and fused with the updated textures using NRNet. In Fig. 12, from frame 1 to frame 13, as the field of view expands, visible-light-source prediction becomes progressively more accurate, enabling the rendering of clear and precise shadows. When the light source disappears, it is removed from the prediction, and the estimated ambient lighting continues to remain consistent with the background.

![Figure 12: Visualization results on real-world scenes with dynamic lighting, where two chrome balls are placed in the scene as lighting references](/content/papers/TOG2025/figures/real-world-dynamic.webp "layout:half")

**Figure 12.** Visualization results on real-world scenes with dynamic lighting, where two chrome balls are placed in the scene as lighting references. The red boxes indicate the initial positions of the objects.

##### Results on predicted depth and pose as input

To evaluate performance without ground-truth depth or poses, we test on the real-world dataset of [4], which lacks both. We use CUT3R [55] to estimate them. As shown in Fig. 13, our method achieves detail comparable to [4], with slightly less smooth lighting estimation. However, it requires far fewer parameters than Spherical Gaussian Light Volumes (SGLV) [4], making this trade-off acceptable. In addition, our approach is more flexible, as any frame and location can exploit the globally fused geometry and lighting, while [4] is restricted to insertions starting from the first frame.

![Figure 13: Under the real-world input used in 4, we compare the results of spatio-temporally consistent lighting estimation using the estimated poses and depth](/content/papers/TOG2025/figures/li23.webp "layout:half")

**Figure 13.** Under the real-world input used in [4], we compare the results of spatio-temporally consistent lighting estimation using the estimated poses and depth. Our method can choose arbitrary insertion positions at each time step and fully leverages global geometric and lighting information. In contrast, [4] discards lighting fused from previous frames.

### 4.5. Inference Time

Our method demonstrates excellent inference speed, making it highly suitable for real-time applications. We compute the average speed over ten complete inference runs on the test set, with all modules implemented in PyTorch and tested on a single NVIDIA RTX 3090.
The input video sequence has a resolution of 320×240, while all lighting components and the final output are rendered at 256×128.
The runtime of each module is shown in Tab. 4.
The total inference time for all lighting component estimation modules remains within approximately 22 milliseconds. Additionally, the construction of global geometric information, including per-frame point cloud fusion, as well as point cloud splatting and VLS splatting, takes between 1 and 5 milliseconds depending on the number of point clouds. Consequently, our network achieves real-time lighting estimation at roughly 24 frames per second.

**Table 4.** Time consumption of every step of our framework. Lighting splatting includes the point-cloud splatting and visible-light-source splatting.

| Module | Time |
| --- | --- |
| VLSNet | < 4 ms |
| ALNet | < 5 ms |
| PIDNet | < 5 ms |
| NFNet / NRNet | < 5 ms |
| Point cloud fusion | < 2 ms |
| Lighting splatting | < 3 ms |
| TFBlocks | < 4 ms × 4 |
| Total | < 42 ms |

### 4.6. Ablation study

To further analyze the effectiveness of each component in our method, we conduct ablation studies from three aspects: direct light representation, indirect light representation, and network structure. We then perform quantitative and qualitative comparisons.
The test set used for the ablation study is the same as that mentioned in Sec. 4.4.

##### Effectiveness of lighting representation

We separate the lighting components and render spheres with different materials using each individually. Our hybrid Gaussian model combines visible light sources, ambient lighting, and local environment textures, fused spatially by a neural network. As shown in Fig. 14, visible light sources provide the primary illumination and produce distinct yet soft shadows. Ambient lighting adjusts overall color tone and supplements illumination when VLS is absent. Local textures add rich reflection details, especially on specular materials. The fused results closely match the ground truth, though unknown light sources, such as the shadow in the bottom-right of the reference, remain difficult to predict.

![Figure 14: Results of the ablation study on lighting representation are presented](/content/papers/TOG2025/figures/lighting_ablation.webp "layout:half")

**Figure 14.** Results of the ablation study on lighting representation are presented. We show the effects when each lighting component is used independently for rendering.

##### Effectiveness of network design

We analyze the role of each lighting component network through three ablation variants, each removing one network (Tab. 5). Removing VLSNet eliminates the main HDR source and causes large drops in RMSE and MS-SSIM. Without ALNet, missing local texture compensation leads to clear si-RMSE degradation. Excluding NFNet yields little quantitative decline but noticeable qualitative differences.

**Table 5.** Ablation study results on effectiveness of network design.

| Methods | RMSE\(\downarrow\) / D | RMSE\(\downarrow\) / G | RMSE\(\downarrow\) / M | si-RMSE\(\downarrow\) / D | si-RMSE\(\downarrow\) / G | si-RMSE\(\downarrow\) / M |
| --- | --- | --- | --- | --- | --- | --- |
| w/o VLSNet | 0.426 | 0.452 | 0.489 | 0.372 | 0.403 | 0.457 |
| w/o ALNet | 0.489 | 0.512 | 0.546 | 0.455 | 0.484 | 0.536 |
| w/o NFNet | 0.344 | 0.368 | 0.392 | 0.311 | 0.339 | 0.369 |
| Ours | **0.258** | **0.261** | **0.269** | **0.093** | **0.111** | **0.119** |

| Methods | MS-SSIM\(\uparrow\) / D | MS-SSIM\(\uparrow\) / G | MS-SSIM\(\uparrow\) / M | RGB ang.$\downarrow$ / D | RGB ang.$\downarrow$ / G | RGB ang.$\downarrow$ / M |
| --- | --- | --- | --- | --- | --- | --- |
| w/o VLSNet | 0.865 | 0.698 | 0.553 | 5.10 | 5.42 | 5.94 |
| w/o ALNet | 0.772 | 0.573 | 0.519 | 5.94 | 6.21 | 6.59 |
| w/o NFNet | 0.832 | 0.626 | 0.543 | 3.98 | 4.14 | 4.27 |
| Ours | **0.882** | **0.648** | **0.558** | **3.85** | **3.94** | **3.92** |

##### Effectiveness of transformer fusion

To validate the effectiveness of the transformer-based temporal fusion block, we design three variants. The results in Tab. 6 demonstrate that removing the transformer block leads to a significant drop in temporal consistency metrics, while RMSE shows a slight improvement. This may relate to the HDR loss caused by temporal fusion.
When we replace the temporal fusion block with direct averaging, all metrics decrease to varying degrees, although a certain level of spatio-temporal consistency remains. In addition, Fig. 15 presents the prediction results of each component with the temporal fusion block included. Within the same scene, both ALNet and NFNet yield similar color tones, and both PIDNet and VLSNet achieve stable incremental temporal fusion.

**Table 6.** Ablation study results on effectiveness of transformer fusion. We use RMSE\(\downarrow\) to evaluate all networks.

| Network | VLSNet | ALNet | NFNet | PIDNet | NRNet |
| --- | --- | --- | --- | --- | --- |
| w/o TFBlocks | 0.412 | 0.381 | 0.523 | 0.362 | 0.334 |
| w/ Avg. fusion | 0.373 | 0.352 | 0.488 | 0.319 | 0.303 |
| w/ double layers | 0.328 | 0.319 | 0.462 | **0.283** | **0.271** |
| w/ TFBlocks | **0.321** | **0.312** | **0.451** | 0.291 | 0.279 |

![Figure 15: Ablation study on the temporal consistency of different lighting component estimation networks](/content/papers/TOG2025/figures/temporal_consistent.webp "layout:half")

**Figure 15.** Ablation study on the temporal consistency of different lighting component estimation networks. For each network, the first row shows results predicted in a sequence with TFBlock, while the second row shows results obtained by independently predicting each frame.

### 4.7. Limitations

We design our approach specifically for real-time applications, which leads us to balance the level of environmental texture detail and the accuracy of unknown lighting prediction.
Our method relies on local environment textures.
When given areas are too small, the approach degenerates into regressing the spherical Gaussian parameters from the input image.

Furthermore, the high dynamic range in our results primarily benefits from the presence of visible light sources. As shown in Fig. 10 and Fig. 11, when VLS inputs are consistently unavailable, the predicted ambient lighting alone cannot provide sufficient dynamic range, resulting in weaker shadows in our renderings.
When VLS is available, shadow quality is still subject to certain limitations. As illustrated in Fig. 9, in addition to inherent prediction biases from the neural network, small-scale light sources located far from the insertion point may fall below the splatting resolution threshold and thus fail to be rendered, leading to weaker or misaligned shadows. This issue can be alleviated by flexibly adjusting the parameters of VLS, as our parameterized illumination representation allows such adaptation.

Additionally, we assume a Lambertian model for the scene, so specular effects are not explicitly addressed. In practice, we simultaneously handle obvious large-scale reflections when processing dynamic objects and light sources. Since our splatting results do not produce highly detailed environmental textures, minor reflection artifacts can be reasonably ignored. Fig. 7 illustrates this phenomenon, where the albedo estimation removes minor reflections on the floor.

## 5. Conclusion and future work

In this paper, we address the challenges of spatial and temporal consistency in online lighting estimation by using hybrid Gaussian representations with neural spatio-temporal fusion.
Our method reconstructs scene lighting information directly from video streams while maintaining both spatial variability and spatio-temporal consistency, which can be accessed at any frame and position within the video.
Benefiting from real-time inference capability, our approach enables the realistic rendering of virtual objects in augmented reality applications, achieving seamless integration with real-world scenes.

In the future, we plan to extend our method to outdoor scenes since the hybrid Gaussian model is also capable of representing outdoor lighting. Additionally, we intend to expand the point cloud representation directly to 3D Gaussians, which allows us to perform geometric reconstructions and optimizations in parallel with lighting estimation. This approach may enable us to better model spatial-temporal lighting without relying on depth information or camera pose.

## Acknowledgments

This work is partially supported by the National Natural Science Foundation of China (No.61972298, No.62372336, and No.62441209).

## References

[1] Gardner, Marc-André; Sunkavalli, Kalyan; Yumer, Ersin; Shen, Xiaohui; Gambaretto, Emiliano; Gagné, Christian; Lalonde, Jean-François. **Learning to Predict Indoor Illumination from a Single Image.** *ACM Trans. Graph.*, 36, 6, 2017.

[2] Srinivasan, Pratul P; Mildenhall, Ben; Tancik, Matthew; Barron, Jonathan T; Tucker, Richard; Snavely, Noah. **Lighthouse: Predicting lighting volumes for spatially-coherent illumination.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 8080–8089, 2020.

[3] Choi, JunYong; Lee, SeokYeong; Park, Haesol; Jung, Seung-Won; Kim, Ig-Jae; Cho, Junghyun. **MAIR: Multi-View Attention Inverse Rendering with 3D Spatially-Varying Lighting Estimation.** *2023 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 8392–8401, 2023.

[4] Li, Zhengqin; Yu, Li; Okunev, Mikhail; Chandraker, Manmohan; Dong, Zhao. **Spatiotemporally Consistent HDR Indoor Lighting Estimation.** *ACM Trans. Graph.*, 42, 3, 2023.

[5] Liu, Daquan; Long, Chengjiang; Zhang, Hongpan; Yu, Hanning; Dong, Xinzhi; Xiao, Chunxia. **Arshadowgan: Shadow generative adversarial network for augmented reality in single light scenes.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 8139–8148, 2020.

[6] Debevec, Paul. **Rendering Synthetic Objects into Real Scenes: Bridging Traditional and Image-Based Graphics with Global Illumination and High Dynamic Range Photography.** *Proceedings of the 25th Annual Conference on Computer Graphics and Interactive Techniques*, 189–198, 1998. [https://doi.org/10.1145/280814.280864](https://doi.org/10.1145/280814.280864)

[7] Reinhard, Erik; Ward, Greg; Pattanaik, Sumanta; Debevec, Paul. **High Dynamic Range Imaging: Acquisition, Display, and Image-Based Lighting (The Morgan Kaufmann Series in Computer Graphics).** *Morgan Kaufmann Publishers Inc.*, 2005.

[8] Karsch, Kevin; Hedau, Varsha; Forsyth, David; Hoiem, Derek. **Rendering Synthetic Objects into Legacy Photographs.** *ACM Trans. Graph.*, 30, 6, 1–12, 2011.

[9] Karsch, Kevin; Sunkavalli, Kalyan; Hadap, Sunil; Carr, Nathan; Jin, Hailin; Fonte, Rafael; Sittig, Michael; Forsyth, David. **Automatic Scene Inference for 3D Object Compositing.** *ACM Trans. Graph.*, 33, 3, 2014.

[10] Zhang, Edward; Cohen, Michael F.; Curless, Brian. **Emptying, Refurnishing, and Relighting Indoor Spaces.** *ACM Trans. Graph.*, 35, 6, 2016. [https://doi.org/10.1145/2980179.2982432](https://doi.org/10.1145/2980179.2982432)

[11] Barron, Jonathan T; Malik, Jitendra. **Intrinsic scene properties from a single rgb-d image.** *Proceedings of the IEEE Conference on Computer Vision and Pattern Recognition*, 17–24, 2013.

[12] Barron, Jonathan T.; Malik, Jitendra. **Shape, Illumination, and Reflectance from Shading.** *IEEE Transactions on Pattern Analysis and Machine Intelligence*, 37, 8, 1670-1687, 2015. [https://doi.org/10.1109/TPAMI.2014.2377712](https://doi.org/10.1109/TPAMI.2014.2377712)

[13] Wang, Guangcong; Yang, Yinuo; Loy, Chen Change; Liu, Ziwei. **Stylelight: Hdr panorama generation for lighting estimation and editing.** *European Conference on Computer Vision*, 477–492, 2022.

[14] Somanath, Gowri; Kurz, Daniel. **HDR environment map estimation for real-time augmented reality.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 11298–11306, 2021.

[15] Song, Shuran; Funkhouser, Thomas. **Neural illumination: Lighting prediction for indoor environments.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 6918–6926, 2019.

[16] LeGendre, Chloe; Ma, Wan-Chun; Fyffe, Graham; Flynn, John; Charbonnel, Laurent; Busch, Jay; Debevec, Paul. **Deeplight: Learning illumination for unconstrained mobile mixed reality.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 5918–5928, 2019.

[17] Bai, Jiayang; He, Zhen; Yang, Shan; Guo, Jie; Chen, Zhenyu; Zhang, Yan; Guo, Yanwen. **Local-to-Global Panorama Inpainting for Locale-Aware Indoor Lighting Prediction.** *IEEE Transactions on Visualization and Computer Graphics*, 29, 11, 4405-4416, 2023.

[18] Zhao, Junhong; Chalmers, Andrew; Rhee, Taehyun. **Adaptive Light Estimation using Dynamic Filtering for Diverse Lighting Conditions.** *IEEE Transactions on Visualization and Computer Graphics*, 27, 11, 4097-4106, 2021.

[19] Chalmers, Andrew; Zhao, Junhong; Medeiros, Daniel; Rhee, Taehyun. **Reconstructing Reflection Maps Using a Stacked-CNN for Mixed Reality Rendering.** *IEEE Transactions on Visualization and Computer Graphics*, 27, 10, 4073-4084, 2021.

[20] Phongthawee, Pakkapon; Chinchuthakun, Worameth; Sinsunthithet, Nontaphat; Jampani, Varun; Raj, Amit; Khungurn, Pramook; Suwajanakorn, Supasorn. **Diffusionlight: Light probes for free by painting a chrome ball.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 98–108, 2024.

[21] Yu, Hanning; Liu, Wentao; Long, Chengjiang; Dong, Bo; Zou, Qin; Xiao, Chunxia. **Luminance attentive networks for HDR image and panorama reconstruction.** *Computer Graphics Forum*, 40, 7, 181–192, 2021.

[22] Müller, Claus. **Spherical harmonics.** *Springer*, 17, 2006.

[23] Garon, Mathieu; Sunkavalli, Kalyan; Hadap, Sunil; Carr, Nathan; Lalonde, Jean-François. **Fast spatially-varying indoor lighting estimation.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 6908–6917, 2019.

[24] Zhao, Yiqin; Guo, Tian. **Pointar: Efficient lighting estimation for mobile augmented reality.** *Computer Vision–ECCV 2020: 16th European Conference, Glasgow, UK, August 23–28, 2020, Proceedings, Part XXIII 16*, 678–693, 2020.

[25] Wang, Jiaping; Ren, Peiran; Gong, Minmin; Snyder, John; Guo, Baining. **All-frequency rendering of dynamic, spatially-varying reflectance.** *ACM SIGGRAPH Asia 2009 papers*, 1–10, 2009.

[26] Gardner, Marc-André; Hold-Geoffroy, Yannick; Sunkavalli, Kalyan; Gagné, Christian; Lalonde, Jean-François. **Deep parametric indoor lighting estimation.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 7175–7183, 2019.

[27] Li, Mengtian; Guo, Jie; Cui, Xiufen; Pan, Rui; Guo, Yanwen; Wang, Chenchen; Yu, Piaopiao; Pan, Fei. **Deep spherical Gaussian illumination estimation for indoor scene.** *Proceedings of the ACM Multimedia Asia*, 1–6, 2019.

[28] Bai, Jiayang; Guo, Jie; Wang, Chenchen; Chen, Zhenyu; He, Zhen; Yang, Shan; Yu, Piaopiao; Zhang, Yan; Guo, Yanwen. **Deep graph learning for spatially-varying indoor lighting prediction.** *Science China Information Sciences*, 66, 3, 132106, 2023.

[29] Graps, Amara. **An introduction to wavelets.** *IEEE Computational Science and Engineering*, 2, 2, 50–61, 1995.

[30] Zhan, Fangneng; Zhang, Changgong; Hu, Wenbo; Lu, Shijian; Ma, Feiying; Xie, Xuansong; Shao, Ling. **Sparse needlets for lighting estimation with spherical transport loss.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 12830–12839, 2021.

[31] Zhan, Fangneng; Zhang, Changgong; Yu, Yingchen; Chang, Yuan; Lu, Shijian; Ma, Feiying; Xie, Xuansong. **EMLight: Lighting Estimation via Spherical Distribution Approximation.** *Proceedings of the AAAI Conference on Artificial Intelligence*, 2021.

[32] Zhan, Fangneng; Yu, Yingchen; Zhang, Changgong; Wu, Rongliang; Hu, Wenbo; Lu, Shijian; Ma, Feiying; Xie, Xuansong; Shao, Ling. **Gmlight: Lighting estimation via geometric distribution approximation.** *IEEE Transactions on Image Processing*, 31, 2268–2278, 2022.

[33] Weber, Henrique; Garon, Mathieu; Lalonde, Jean-François. **Editable indoor lighting estimation.** *European Conference on Computer Vision*, 677–692, 2022.

[34] Dastjerdi, Mohammad Reza Karimi; Eisenmann, Jonathan; Hold-Geoffroy, Yannick; Lalonde, Jean-François. **Everlight: Indoor-outdoor editable hdr lighting estimation.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 7420–7429, 2023.

[35] Xu, Jun-Peng; Zuo, Chenyu; Zhang, Fang-Lue; Wang, Miao. **Rendering-aware hdr environment map prediction from a single image.** *Proceedings of the AAAI Conference on Artificial Intelligence*, 36, 3, 2857–2865, 2022.

[36] Zhao, Junhong; Xue, Bing; Zhang, Mengjie. **SALENet: Structure-Aware Lighting Estimations From a Single Image for Indoor Environments.** *IEEE Transactions on Image Processing*, 33, 6806-6820, 2024. [https://doi.org/10.1109/TIP.2024.3512381](https://doi.org/10.1109/TIP.2024.3512381)

[37] Shen, Shiyuan; Bao, Zhongyun; Xu, Wenju; Xiao, Chunxia. **IllumiDiff: Indoor Illumination Estimation from a Single Image with Diffusion Model.** *IEEE Transactions on Visualization and Computer Graphics*, 2025.

[38] Li, Zhengqin; Shafiei, Mohammad; Ramamoorthi, Ravi; Sunkavalli, Kalyan; Chandraker, Manmohan. **Inverse rendering for complex indoor scenes: Shape, spatially-varying lighting and SVBRDF from a single image.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 2475–2484, 2020.

[39] Li, Zhengqin; Shi, Jia; Bi, Sai; Zhu, Rui; Sunkavalli, Kalyan; Hašan, Miloš; Xu, Zexiang; Ramamoorthi, Ravi; Chandraker, Manmohan. **Physically-based editing of indoor scene lighting from a single image.** *European Conference on Computer Vision*, 555–572, 2022.

[40] Wang, Zian; Philion, Jonah; Fidler, Sanja; Kautz, Jan. **Learning indoor inverse rendering with 3d spatially-varying lighting.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 12538–12547, 2021.

[41] Sengupta, Soumyadip; Gu, Jinwei; Kim, Kihwan; Liu, Guilin; Jacobs, David W; Kautz, Jan. **Neural inverse rendering of an indoor scene from a single image.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 8598–8607, 2019.

[42] Lyu, Linjie; Tewari, Ayush; Habermann, Marc; Saito, Shunsuke; Zollhöfer, Michael; Leimkühler, Thomas; Theobalt, Christian. **Diffusion Posterior Illumination for Ambiguity-Aware Inverse Rendering.** *ACM Trans. Graph.*, 42, 6, 2023.

[43] Zhu, Rui; Li, Zhengqin; Matai, Janarbek; Porikli, Fatih; Chandraker, Manmohan. **Irisformer: Dense vision transformers for single-image inverse rendering in indoor scenes.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 2822–2831, 2022.

[44] Choi, JunYong; Sagong, Min-cheol; Lee, SeokYeong; Jung, Seung-Won; Kim, Ig-Jae; Cho, Junghyun. **Channel-wise Noise Scheduled Diffusion for Inverse Rendering in Indoor Scenes.** *Proceedings of the Computer Vision and Pattern Recognition Conference*, 5773–5782, 2025.

[45] Wang, Xuecan; Xiao, Shibang; Liang, Xiaohui. **LightOctree: Lightweight 3D Spatially-Coherent Indoor Lighting Estimation.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 4536–4545, 2024.

[46] Wang, Ning; Funt, Brian; Lang, Congyan; Xu, De. **Video-based illumination estimation.** *Computational Color Imaging: Third International Workshop, CCIW 2011, Milan, Italy, April 20-21, 2011. Proceedings 3*, 188–198, 2011.

[47] Xing, Guanyu; Liu, Yanli; Qin, Xueying; Peng, Qunsheng. **A practical approach for real-time illumination estimation of outdoor videos.** *Computers &Graphics*, 36, 7, 857–865, 2012.

[48] Liu, Bin; Xu, Kun; Martin, Ralph R. **Static scene illumination estimation from videos with applications.** *Journal of Computer Science and Technology*, 32, 430–442, 2017.

[49] Wang, Yusen; Li, Zongcheng; Jiang, Yu; Zhou, Kaixuan; Cao, Tuo; Fu, Yanping; Xiao, Chunxia. **NeuralRoom: Geometry-Constrained Neural Implicit Surfaces for Indoor Scene Reconstruction.** *ACM Transactions on Graphics (TOG)*, 41, 6, 1–15, 2022.

[50] Wang, Ziqi; Luo, Fei; Long, Xiaoxiao; Zhang, Wenxiao; Xiao, Chunxia. **Learning long-range information with dual-scale transformers for indoor scene completion.** *2023 IEEE/CVF International Conference on Computer Vision (ICCV)*, 18523–18533, 2023.

[51] Zhang, Wenxiao; Zhou, Huajian; Dong, Zhen; Yan, Qingan; Xiao, Chunxia. **Rank-pointretrieval: Reranking point cloud retrieval via a visually consistent registration evaluation.** *IEEE Transactions on Visualization and Computer Graphics*, 29, 9, 3840–3854, 2022.

[52] Huang, Letian; Bai, Jiayang; Guo, Jie; Li, Yuanqi; Guo, Yanwen. **On the error analysis of 3d gaussian splatting and an optimal projection strategy.** *European conference on computer vision*, 247–263, 2024.

[53] Ronneberger, Olaf; Fischer, Philipp; Brox, Thomas. **U-net: Convolutional networks for biomedical image segmentation.** *Medical image computing and computer-assisted intervention–MICCAI 2015: 18th international conference, Munich, Germany, October 5-9, 2015, proceedings, part III 18*, 234–241, 2015.

[54] Karen Simonyan; Andrew Zisserman. **Very Deep Convolutional Networks for Large-Scale Image Recognition.** *3rd International Conference on Learning Representations, ICLR 2015*, 2015.

[55] Wang, Qianqian; Zhang, Yifei; Holynski, Aleksander; Efros, Alexei A; Kanazawa, Angjoo. **Continuous 3d perception model with persistent state.** *Proceedings of the Computer Vision and Pattern Recognition Conference*, 10510–10522, 2025.

[56] Dosovitskiy, Alexey; Beyer, Lucas; Kolesnikov, Alexander; Weissenborn, Dirk; Zhai, Xiaohua; Unterthiner, Thomas; Dehghani, Mostafa; Minderer, Matthias; Heigold, G; Gelly, S; others. **An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale.** *International Conference on Learning Representations*, 2020.

[57] Xing, Xiaoyan; Groh, Konrad; Karaoglu, Sezer; Gevers, Theo. **Intrinsic appearance decomposition using point cloud representation.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 4232–4236, 2023.

[58] Qi, Charles R; Su, Hao; Mo, Kaichun; Guibas, Leonidas J. **Pointnet: Deep learning on point sets for 3d classification and segmentation.** *Proceedings of the IEEE conference on computer vision and pattern recognition*, 652–660, 2017.

[59] Raistrick, Alexander; Mei, Lingjie; Kayan, Karhan; Yan, David; Zuo, Yiming; Han, Beining; Wen, Hongyu; Parakh, Meenal; Alexandropoulos, Stamatis; Lipson, Lahav; others. **Infinigen indoors: Photorealistic indoor scenes using procedural generation.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 21783–21794, 2024.

[60] McCormac, John; Handa, Ankur; Leutenegger, Stefan; Davison, Andrew J. **Scenenet rgb-d: Can 5m synthetic images beat generic imagenet pre-training on indoor segmentation?.** *Proceedings of the IEEE International Conference on Computer Vision*, 2678–2687, 2017.

[61] He, Kaiming; Zhang, Xiangyu; Ren, Shaoqing; Sun, Jian. **Deep residual learning for image recognition.** *Proceedings of the IEEE conference on computer vision and pattern recognition*, 770–778, 2016.

[62] Kingma, Diederik P. **Adam: A method for stochastic optimization.** *arXiv preprint arXiv:1412.6980*, 2014.

[63] Grosse, Roger; Johnson, Micah K; Adelson, Edward H; Freeman, William T. **Ground truth dataset and baseline evaluations for intrinsic image algorithms.** *2009 IEEE 12th International Conference on Computer Vision*, 2335–2342, 2009.

[64] Yang, Lihe; Kang, Bingyi; Huang, Zilong; Zhao, Zhen; Xu, Xiaogang; Feng, Jiashi; Zhao, Hengshuang. **Depth anything v2.** *Advances in Neural Information Processing Systems*, 37, 21875–21911, 2024.

[65] Shotton, Jamie; Glocker, Ben; Zach, Christopher; Izadi, Shahram; Criminisi, Antonio; Fitzgibbon, Andrew. **Scene Coordinate Regression Forests for Camera Relocalization in RGB-D Images.** *Proceedings of the IEEE Conference on Computer Vision and Pattern Recognition (CVPR)*, 2013.
