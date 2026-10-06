## Abstract

Estimating panoramic illumination from a single limited-FOV input image is a critical yet challenging task for rendering realistic objects with complex materials in augmented reality.
Existing methods typically either estimate parameterized lighting models or directly generate panoramas in an end-to-end manner.
However, both approaches present significant challenges:
(1) Parameterized methods struggle to simultaneously capture both high-frequency and low-frequency information under real lighting conditions, and lack a unified model for indoor and outdoor scenes.
(2) Direct generation methods often produce unpredictable results, making it difficult to control the position, color, and structure of light sources in the output panorama.
In this paper, we propose a unified illumination estimation method based on pretrained diffusion models guided by Hierarchical Equal Area isoLatitude Pixelization (HEALPix).
We introduce HEALPix as a novel representation for panoramic illumination, providing a discrete and structured parameterization that supports uniform spherical sampling and retains high-frequency lighting variations.
Based on this representation, we construct a conditional illumination diffusion model to generate out-of-view illumination content in a perceptually compressed LDR space.
To support direct HDR output, we propose a reversible HDR compression strategy compatible with diffusion model training.
Extensive experiments demonstrate that our Illumination Explorer generates HDR panoramas with high illumination accuracy and rich textural detail, outperforming previous methods in realistic composition for 3D objects with different reflective materials.
Code is available at [https://github.com/nauyihsnehs/IllumiExp](https://github.com/nauyihsnehs/IllumiExp).

**Keywords.** Illumination estimation, 3D object insertion, Compositing, Augmented reality.

![Figure 1: Two visualization cases of HDR panorama estimation and the corresponding illumination rendering results of inserted 3D objects in indoor (left) and outdoor (right) scenes using our](/content/papers/TIP2026/pictures/teaser.webp "layout:half")

**Figure 1.** Two visualization cases of HDR panorama estimation and the corresponding illumination rendering results of inserted 3D objects in indoor (left) and outdoor (right) scenes using our Illumination Explorer.

## 1. Introduction

Image-based illumination estimation [1, 2, 3, 4, 5, 6] aims to recover the panoramic illumination map from a single limited-FOV input image.
As a fundamental requirement for realistic augmented reality (AR) [7, 8, 9] and a core research area in computer graphics [10], it has broad applications in the entertainment industry and for visual effects.
Accurate illumination estimation is particularly critical for seamlessly inserting 3D objects into real-world scenes, as inaccuracies may produce visually inconsistent artifacts that degrade the user experience.

However, estimating a complete 360° HDR environment map from an LDR limited-FOV input image remains challenging. Existing methods still exhibit significant limitations in reconstructing accurate panoramic lighting, primarily reflected in the following aspects:
(1) Accurately modeling and predicting key lighting attributes such as light source positions, color tones, and intensities within the complete scene.
(2) Generating rich texture details and capturing environment textures and geometric structures that contain full-frequency lighting information, as high-frequency details are often overly smoothed or lost.
(3) Reconstructing a reasonable dynamic range to provide lighting intensity and contrast for virtual objects that match the brightness of real environments, both indoors and outdoors.

Existing deep learning-based illumination estimation methods mainly predict illumination parameters or directly infer HDR panoramas using generative models to represent scene illumination information. The methods [11, 12, 13] formulated illumination estimation as an illumination-parameter regression problem and estimated the panoramic lighting distribution of the entire scene, but such methods may be insufficient to reproduce the rich environment texture required for realistic rendering of highly reflective materials.
Some methods employed generative models such as GANs [14, 15] and diffusion models [16, 17] to directly generate illumination panoramas from limited-FOV input images. However, these methods often produce highly variable results and still struggle to accurately model light source positions and intensities.
Besides, constructing a universal illumination model that can uniformly represent both indoor and outdoor lighting is still a key challenge in this field.

Motivated by these observations, we explore a more effective generative model for estimating out-of-view illumination, one that considers both the all-frequency illumination distribution and the scene's content structure. To this end, we introduce Illumination Explorer, an HDR panorama generative model guided by an illumination distribution represented in Hierarchical Equal Area isoLatitude Pixelization (HEALPix) [18].
HEALPix provides an equal-area pixelization of the sphere with a standard integer indexing scheme, offering a compact and uniform discrete representation of spherical illumination.
This representation treats spherical pixels as parameters and combines compact, equal-area spherical sampling with HDR per-pixel radiance values, yielding uniform coverage while preserving high-frequency illumination detail in the environment map.
For compatibility with text-to-image diffusion models pretrained on regular 2D pixel grids, we resample the HEALPix representation into an equirectangular panorama.
This enables our model to generate a faithful HDR panorama, which can be used to render 3D objects with reflective materials, as shown in Fig. 1.

As illustrated in Fig. 2, our framework consists of three main components:
(1) A HEALPix-based illumination estimation model that predicts an approximate illumination distribution and the corresponding scene structure.
(2) A conditional illumination diffusion module (CIDM) that uses the estimated illumination and content information to generate an LDR panorama with out-of-view content in a compressed latent space.
(3) An invertible compression method transforms HDR environment maps into a Gaussian distribution for CIDM training, allowing for the direct reconstruction of the output into the HDR domain.

![Figure 2: The pipeline of our Illumination Explorer, which consists of three parts: a HEALPix-based illumination estimation module, a conditional illumination diffusion model (CIDM) for gene](/content/papers/TIP2026/pictures/pipeline.webp)

**Figure 2.** The pipeline of our Illumination Explorer, which consists of three parts: a HEALPix-based illumination estimation module, a conditional illumination diffusion model (CIDM) for generating out-of-view content, and an HDR compression and decompression strategy for direct HDR output from the diffusion model. The VAE is omitted for clarity.

Specifically, given an LDR limited-FOV input image, we first extract features using a large backbone network to obtain a set of latent vectors corresponding to the target number of HEALPix pixels. These features are then processed by a spherical 1D U-Net to predict the HDR HEALPix lighting. The predicted lighting is converted into an environment map that captures the scene’s low-frequency illumination and light source distribution.
At this stage, the environment map still lacks high-frequency details and sufficient dynamic range, making it inadequate for rendering realistic reflections on glossy surfaces. To address this, we further employ CIDM to generate an HDR panorama with rich details.

CIDM is built upon Stable Diffusion [19] and ControlNet [20], and it accepts three conditional inputs: a CLIP-encoded image [21] as an alternative to text prompts, the HDR HEALPix lighting providing illumination and structural guidance, and a partially-observed panorama containing projected RGB observations and an observation-mask channel.
Since HDR environment maps exhibit extreme dynamic range and heavy-tailed luminance distributions, directly training diffusion models on HDR data may lead to optimization instability, where extreme luminance values dominate the training gradients.
To mitigate this issue, we compress HDR environment maps into a perceptually LDR domain during training using perceptual quantizer (PQ) encoding and apply a Gaussianizing cumulative distribution function (CDF) mapping to better approximate a Gaussian distribution. The same compression is applied to HEALPix lighting.
At inference time, we use the inverse transforms to decompress the denoised output to obtain HDR environment maps that retain rich detail and high dynamic range, without requiring an additional inverse tone mapping network [22].

Extensive experiments demonstrate that our method achieves state-of-the-art illumination prediction accuracy in both indoor and outdoor scenes, exhibiting a higher dynamic range and more realistic texture details.
Our contributions are summarized in the following three aspects:

- Introduce HEALPix to represent lighting, enabling the modeling of all-frequency components of panoramic illumination to capture global diffuse effects while preserving local high-frequency light sources.
- Propose a novel HDR panorama generation pipeline that uses a HEALPix CNN to estimate lighting distributions and guide a pretrained diffusion model to synthesize high-quality HDR panoramas.
- Design an HDR compression strategy that fine-tunes a pretrained diffusion model in the compressed domain and reconstructs HDR panoramas by direct decompression after sampling.

## 2. Related Work

Illumination estimation is widely used in object relighting and image synthesis. It is a subtask of inverse rendering and scene understanding, and supports applications such as augmented reality, photorealistic object insertion, material estimation, and 3D reconstruction.
Related illumination-aware image editing tasks include highlight and shadow removal, foreground harmonization, and illumination harmonization [23, 24, 25, 26].
Early works[1] relied on geometric or photometric assumptions and often required auxiliary inputs such as known shapes, poses, or scene depth, which limited their applicability in unconstrained environments.

Recently, many deep learning-based methods have been introduced to illumination estimation.
For single limited-FOV input images, there are two main categories:
(1) Parameterization-based methods that predict the illumination representation parameters.
(2) Methods based on environment maps that generate the corresponding illumination maps.
In addition, some methods estimate 3D lighting via inverse rendering [27, 28, 29], using extra inputs or joint optimization of geometry, material and illumination.
In our work, we mainly study illumination estimation from a single LDR limited-FOV input image.

### 2.1. Parameterized lighting

Parameterization-based methods predict compact representations of scene illumination.
For outdoor lighting, sky-model [30] parameterizations are well established,
and later works [31, 32, 33, 34, 13] typically learned to regress these parameters with deep networks.
For indoor illumination parameterization, existing work primarily models low-frequency lighting using spherical basis functions [35]. Common parameterizations include spherical harmonics[12, 36, 37], spherical Gaussians [38, 11, 39, 40, 41, 15] (including anisotropic variants [42, 17, 43]), SG and SH hybrids [44, 45], wavelets [46], and SG-based volumetric forms [47, 48, 49] for near-field effects.
Gardner *et al.* [11] parameterized the scene illumination into the light directions, light intensities, and light color with spherical Gaussian functions.
Bai *et al.* [40] approximated low dimensional illumination information by using a spherical Gaussian distribution with fixed directions and bandwidth.
However, the limited parameters are not able to sufficiently represent the realistic and rich content-texture details of the scene.
Our HEALPix-based [18] representation enables all-frequency, spatially explicit modeling without committing to a restrictive basis.

### 2.2. HDR panorama generation

Compared with parametric representations, full HDR panoramas provide richer environmental detail and can leverage strong priors from modern generative models without separately modeling indoor and outdoor scenes.
Early convolutional approaches [50, 51, 52] generated panoramas in an end-to-end manner.
Gardner *et al.* [50] employed a two-step training strategy to generate illumination maps.
Subsequent GAN-based pipelines introduce adversarial objectives [4, 53, 39, 5, 9] and advanced generators [14, 41, 15, 54, 45, 43], yielding sharper details and more realistic textures.
Song *et al.* [4] constructed the panorama to predict unobserved content in a step-by-step learning manner.
Besides, StyleLight [14] exploited a coupled dual-StyleGAN network to produce HDR panoramas.
With the rapid evolution of diffusion models [55], recent methods build on large pretrained text-to-image backbones [19, 56, 20] to inpaint [16] or outpaint [17, 57, 58, 59] missing regions and synthesize high-quality panoramic lighting.
However, these illumination estimation methods exhibit high stochasticity when generating panoramas, making light-source positions and content structure difficult to control.

### 2.3. Inverse tone mapping

Existing generative backbones are predominantly designed for LDR images, precluding direct HDR synthesis. A common solution is to generate an LDR panorama first and then apply inverse tone mapping (ITM) [22, 17, 4, 51, 5, 54], but most ITM methods require dedicated retraining for equirectangular panoramas [60, 61, 8]. Exposure bracket fusion [62, 63] offers an alternative at the cost of higher memory. Another strategy encodes HDR into a logarithmic [29] or PQ [59] domain for generation, then inverts the mapping. However, these encodings do not guarantee Gaussian-distributed values, hindering accurate recovery of extreme luminance. Our method combines PQ encoding with dataset-driven CDF matching (Sec. 3.3) to Gaussianize the latent space, enabling stable diffusion training and faithful highlight reconstruction without exposure fusion or a dedicated ITM network. This strategy also supports dynamic-range expansion from LDR panoramas through VAE fine-tuning alone.

## 3. Proposed Method

As shown in Figure 2, our method integrates a HEALPix-based (Sec. 3.1) illumination estimation network that learns the primary lighting distribution from the input image (Sec. 3.2), a conditional diffusion model (Sec. 3.4) that generates out-of-view content, and an HDR compression mechanism (Sec. 3.3) that enables the diffusion model to directly produce HDR outputs.

### 3.1. HEALPix Lighting

In contrast to previous illumination representations that rely on spherical basis functions such as spherical Gaussians (SG), anisotropic spherical Gaussians (ASG), or spherical harmonics (SH), as shown in Fig. 3, we adopt a direct discretization of the unit sphere via the Hierarchical Equal Area iso-Latitude Pixelization (HEALPix) [18].
HEALPix provides a natural way to represent spherical signals, such as environment maps, by partitioning the sphere into equal-area cells arranged along isolatitude rings.
Fig. 4 illustrates the discretization geometrically by comparing equirectangular grids, common SG/ASG sampling points (e.g., Fibonacci [64, 6]), and HEALPix on the unit sphere.

![Figure 3: Comparison of different illumination representations.](/content/papers/TIP2026/pictures/ablation-representation.webp "layout:aside")

**Figure 3.** Comparison of different illumination representations.

![Figure 4: Comparison of different spherical discretization methods](/content/papers/TIP2026/pictures/3d-points.webp "layout:half")

**Figure 4.** Comparison of different spherical discretization methods. HEALPix exhibits a structured iso-latitude arrangement with strictly equal-area pixels, combining efficient indexing with uniform spherical weighting.

Given a HEALPix resolution parameter $N_{\text{side}}$, the sphere $\mathbb{S}^2$ is discretized into $N_{\text{pix}} = 12 N_{\text{side}}^2$ equal-area pixels. Each pixel corresponds to a representative direction $\omega_i \in \mathbb{S}^2$ (for example, the pixel center) and is assigned a radiance value $L(\omega_i) \in \mathbb{R}^3$. This discretization provides a directional representation of illumination analogous to an HDR environment map. Spherical integrals that arise in image-based lighting can then be approximated by uniform sums:

$$
\int_{\mathbb{S}^2} L(\omega)\, d\omega
\;\approx\;
\sum_{i=1}^{N_{\text{pix}}} L(\omega_i)\, \Delta\omega,
\qquad
\Delta\omega = \frac{4\pi}{N_{\text{pix}}},
\tag{1}
$$

where the constant solid angle $\Delta\omega$ follows from the equal-area property of HEALPix pixels.

This discretization offers several appealing properties. First, the learning target is defined natively on the sphere. Equirectangular methods predict pixels on a planar projection of the sphere, so the supervision and neighborhood geometry inherit projection distortions.
In HEALPix, each output corresponds to a spherical pixel and an associated direction with a fixed solid angle, which enables direct learning on $\mathbb{S}^2$ without distortion-induced bias.

Second, HEALPix is faster and more accurate to obtain from a given panorama than SG/SH. From an HDR equirectangular image, HEALPix values are produced by simple parallel resampling, and no non-linear fitting is required.
In contrast, SG needs solving a large, non-convex optimization over many lobes (including amplitude, direction, sharpness), which is slow and sensitive to initialization.
SH requires computing $(\ell_{\max}+1)^2$ coefficients and pushing to high orders to capture point-like light sources, risking ringing and noise amplification.
With HEALPix, the parameters are simply per-pixel radiances, which are directly supervised from images and remain well suited to gradient-based learning. Its inherent hierarchy via $N_{\text{side}}$ also makes resolution changes and coarse-to-fine refinement straightforward when needed.

Third, HEALPix provides explicit, isolatitude neighborhood structure on the sphere. Although it is not a planar grid, its fixed solid-angle pixels and ring layout define consistent local adjacency, enabling dense per-direction supervision and simple local operators defined directly on $\mathbb{S}^2$.
SG, ASG, and SH regress only a small set of global components and often underfit localized light sources. In contrast, HEALPix predicts the full spherical radiance as per-pixel values, providing an interpretable representation that preserves both high-frequency light sources and low-frequency ambient illumination.

In our framework, HEALPix serves both as a spherical illumination representation and, after reprojection, as dense guidance that constrains diffusion generation. Sec. 4.4 further evaluates these two roles.

### 3.2. HEALPix U-Net for illumination estimation

To estimate HEALPix lighting, we design a 1D U-Net [65] that regresses pixel-wise radiance on the sphere.
Given an input image, we first extract a global feature using a ConvNeXt-based encoder [66]. A set of fully connected layers then maps this feature to an $N_{\text{pix}}$-dimensional representation defined on the HEALPix pixels. We subsequently employ a U-Net with HEALPix convolution [67] to learn the primary lighting distribution $\hat{L}(\omega_i)$.
To perform convolution, for each pixel, we collect the central feature and up to eight neighboring features provided by the RING [18] indexing scheme, with circular wrap-around in longitude. Downsampling and upsampling follow the HEALPix hierarchy by mapping features between different resolutions. See the supplementary for more details.

For supervision, we employ an $L_2$ regression loss with an additional Laplacian regularization term:

$$
\mathcal{L}_{reg} = \frac{1}{N_{pix}} \sum_{i=1}^{N_{pix}} \|\hat{L}(\omega_i) - L(\omega_i)\|_2^2 + \lambda \,\mathcal{L}_{lap},
\tag{2}
$$

where $\mathcal{L}_{lap}$ denotes a Laplacian smoothing loss defined on the neighborhood graph of HEALPix pixels. This loss penalizes large variations between adjacent directions and promotes coherent illumination distributions.
We set $\lambda = 0.1$ in all experiments.
This value balances compact emitter preservation and local noise suppression. Further analysis is provided in the supplementary material.

### 3.3. HDR Compression for Gaussian Distribution

**High dynamic range in diffusion models.**
Training diffusion models directly on raw HDR panoramas often fails to converge because scene illumination exhibits a heavy-tailed luminance distribution.
Although high intensity light sources occupy only a few pixels, their extreme brightness can dominate the gradient statistics and destabilize optimization.

An intuitive approach is to compress HDR images into the LDR domain before training.
Lyu et al. [29] apply logarithmic scaling to reduce dynamic range. However, the transformed residuals remain non-Gaussian, and the inverse mapping tends to overly attenuate highlights, yielding dimmer reconstructions with flattened overall brightness.
EdgeRelight360 [59] encodes luminance using the ST 2084 standard PQ curve and then quantizes the result to *uint8*. Although it yields stable training, the pixel value still does not follow a Gaussian distribution, and the compression is overly aggressive, causing decompressed outputs to often exhibit luminance overflow.

In contrast, our solution is to design a monotone, invertible transform that maps HDR values into an approximately Gaussian distribution, so that forward noising and reverse denoising can be performed in a statistically coherent space, as shown in Fig. 5.

![Figure 5: We present an invertible process that maps an HDR distribution to a Gaussian distribution.](/content/papers/TIP2026/pictures/cdf.webp)

**Figure 5.** We present an invertible process that maps an HDR distribution to a Gaussian distribution.

**Perceptual dynamic-range transform.**
Inspired by EdgeRelight360 [59], we first adopt the ST 2084 Perceptual Quantizer (PQ) [68] to compress linear luminance values $F_D \in \mathbb{R}_{\ge 0}$ (cd/m\(^2\)) into a perceptually uniform code value:

$$
V = \mathrm{PQ}(F_D) =
\left(
\frac{c_1+c_2(F_D/L_{\max})^{m_1}}
{1+c_3(F_D/L_{\max})^{m_1}}
\right)^{m_2},
\tag{3}
$$

where $m_1,m_2,c_1,c_2,c_3$ are ST 2084 constants and $L_{\max}=10{,}000$ cd/m\(^2\) (see exact values in the supplementary material). This step tames magnitudes across orders of scale while preserving rank.

**CDF matching and gaussianization.**
Although PQ reduces dynamic range, the distribution of $V$ remains non-Gaussian.
We normalize the PQ code value into $v\!\in\![0,1]$, then map its empirical CDF value through a probit to a unit Gaussian and train the diffusion model in this Gaussianized space.

For a real-valued random variable $X$, its cumulative distribution function is
$F_X(x)=\Pr[X\le x]$, where $F_X$ is the percentile (rank) of a value within the distribution.
We estimate an empirical CDF $\hat F$ from our dataset for training (more than 3,000 panoramas), by aggregating per-pixel samples after PQ compression.
Concretely, we normalize the PQ-compressed signal by

$$
v=\operatorname{clip}\!\big(V/V_{\max},\,0,\,1\big),
\tag{4}
$$

where $V_{\max}=\mathrm{PQ}(F_{\max})$ is computed from the compression-domain clipping bound $F_{\max}$.
We then Gaussianize $v$ via

$$
\mathcal{Z} \;=\; \Phi^{-1}\!\big(\hat F(v)\big),
\tag{5}
$$

where $\Phi^{-1}$ is the inverse CDF of the standard normal distribution.
Thus $\mathcal{Z}$ is approximately $\mathcal{N}(0,1)$, matching the noise model of denoising diffusion.

We implement $\hat F$ and its inverse $\hat F^{-1}$ using a monotone lookup table constructed from the training data. The table stores either (value, percentile) pairs or percentiles at fixed knots, and we apply monotone piecewise linear interpolation to evaluate $\hat F(\cdot)$ and $\hat F^{-1}(\cdot)$ efficiently while avoiding non-monotonic artifacts.

At inference, we invert the mapping:
$\hat u=\Phi(\mathcal{Z})$, then $\hat v=\hat F^{-1}(\hat u)$, and finally recover HDR luminance by $\hat F_D=\mathrm{PQ}^{-1}(V_{\max}\hat v)$.
This keeps the transform monotone and numerically stable, preserves floating-point precision, and enables faithful highlight reconstruction.

Beyond Gaussianizing the marginal distribution, CDF matching balances different intensity ranges and reduces the influence of sparse highlights during diffusion training and sampling. Sec. 4.4 further evaluates this effect in the complete pipeline.

### 3.4. Conditional Illumination Diffusion Models

Our conditional illumination diffusion models synthesize full HDR panoramas from limited-FOV input images, guided by both a partially-observed panorama and the HEALPix-based illumination representation. Unlike earlier frameworks that relied on separate primary light maps and structural maps, our HEALPix lighting already captures both global lighting distribution and coarse structural cues. We therefore adopt a dual-control strategy, where the HEALPix lighting provides illumination priors while the partially-observed panorama provides projected RGB observations together with an observation-mask channel. Both conditions are injected into the denoising network via a ControlNet module [20].

**HDR compression.**
Both ground-truth panoramas and HEALPix conditions are transformed to the Gaussianized latent space $\mathcal{Z}$ (defined in Eq. (5)) by Eqs. (3)–(5). Diffusion training proceeds entirely in this Gaussianized space, with the standard forward noising process [55]:

$$
Z_t = \sqrt{\bar{\alpha}_t}\,Z_0 + \sqrt{1-\bar{\alpha}_t}\,\varepsilon, \quad \varepsilon \sim \mathcal{N}(0,I).
\tag{6}
$$

**ControlNet dual conditioning.**
During denoising, we incorporate two control signals: (i) the partially-observed panorama $\mathbf{P}$ and (ii) the reprojected HEALPix lighting $\mathbf{H}$. The two inputs are processed by separate hint encoders rather than concatenated at the input. At every encoder resolution and at the middle block, each branch produces a control feature that is mapped by an independently initialized zero convolution [20] and injected into the corresponding decoder feature of the denoising U-Net.
The zero initialization preserves the pretrained diffusion backbone at the start of fine-tuning. The partially-observed-panorama stream preserves observed content and boundary consistency, while the HEALPix stream supplies global tone and light-source guidance. Observed-region preservation is further evaluated in the supplementary material.

The Stable Diffusion backbone uses CLIP [21] embeddings as a global conditioning signal. To reduce reliance on textual prompts, we replace the CLIP text encoder with a CLIP vision encoder, obtaining embeddings directly from the input image. This modification provides a semantically rich and spatially coherent conditioning signal, while avoiding inconsistencies between textual descriptions and image content.
Sec. 4.4 evaluates how this image condition affects semantics and style relative to the illumination constraints provided by HEALPix.

**Training objective.**
The reverse transition is parameterized as:

$$
P_{\theta}(Z_{t-1} \mid Z_t, \mathbf{H}, \mathbf{P}) =
\mathcal{N}\!\left(Z_{t-1};\,\mu_{\theta}(Z_t,\mathbf{H},\mathbf{P},t),\,\sigma_t^2 \mathbf{I}\right),
\tag{7}
$$

The denoiser $\epsilon_{\theta}$ is trained to predict the Gaussian noise with the standard objective [55] and a statistical regularizer:

$$
\begin{aligned}
\mathcal{L} &= \mathcal{L}_{\text{diff}} + \mathcal{L}_{\text{stat}},\\
\mathcal{L}_{\text{diff}} &= \mathbb{E}_{Z_0,\mathbf{H},\mathbf{P},t,\epsilon \sim \mathcal{N}(0,I)}
\left[ \left\| \epsilon - \epsilon_{\theta}(Z_t,\mathbf{H},\mathbf{P},t) \right\|_2^2 \right],\\
\mathcal{L}_{\text{stat}} &= \lambda_\mu \,\|\mu_{\text{pred}} - \mu_{\text{gt}}\|_1
+ \lambda_\sigma \,\|\sigma_{\text{pred}} - \sigma_{\text{gt}}\|_1,
\end{aligned}
\tag{8}
$$

where $\mu$ and $\sigma$ denote per-image mean and standard deviation. We set $\lambda_\mu = 0.01$ and $\lambda_\sigma = 0.05$ in all experiments.

**HDR decompression.**
At inference, after reverse denoising in the Gaussianized space, the final variables $\hat{Z}_0$ are mapped back to HDR panoramas through the inverse transform (Sec. 3.3). Since the compression already ensures statistical compatibility with Gaussian diffusion, no further HDR enhancement network is required.

## 4. Experiments

### 4.1. Dataset and Implementation Details

Our dataset is assembled from the Laval HDR Dataset [50, 69] and additional HDR panoramas collected from the same online sources used in text2light [22], comprising a total of 3,463 images. We augment this collection by applying rotations to each panorama, which generates 34,630 paired samples. Each pair consists of an HDR panorama, a local perspective view corresponding to its 90-degree central crop, and pre-computed HEALPix lighting as ground truth (see the supplementary material).
For each augmented sample, we first rotate the panorama around the vertical axis. We then crop an upright square perspective view with a $90^\circ$ field of view, without applying pitch or roll perturbation.

For the HEALPix U-Net, we adopt ConvNeXt‑base [66] as the backbone to extract features from limited-FOV input images and initialize its weights with pretrained parameters. The input resolution is $224 \times 224$. The network predicts HEALPix lighting at $N_{side} = 16$, corresponding to $3,072$ HEALPix pixels, which we then reproject to a $512 \times 256$ panorama to serve as the HDR HEALPix lighting. We train this model for 30,000 steps with a batch size of 32 using AdamW [70] and an initial learning rate of $10^{-4}$.

For the Conditional Illumination Diffusion Models, we fine-tune Stable Diffusion V1.5 [19] with ControlNet [20]. We use $224 \times 224$ images for CLIP [21] encoding and provide the $512 \times 256$ partially-observed panorama as ControlNet input.
We first fine-tune the VAE for 30,000 steps with a batch size of 5 on compressed-space HDR panoramas, starting from the LDM-8 (KL) checkpoint [19]. Next, we train ControlNet with a batch size of 12 for 30,000 steps using $\mathcal{L}_{\text{diff}}$ at a learning rate of $10^{-4}$, and then continue training for an additional 10,000 steps using $\mathcal{L}_{\text{stat}}$ at a learning rate of $10^{-5}$. More details of the HDR compression parameters are in the supplementary material.
We train all modules on a single GeForce RTX 3090, and full training requires approximately two days.

We compare our method with 9 methods [50, 12, 11, 6, 14, 41, 15, 16, 17] in indoor scenes and 4 methods [33, 14, 16, 17] in outdoor scenes, all of which have made their test set results or source code publicly available.
The indoor scenes are from the Laval Indoor dataset [50], following the test set split from [41], with a total of 2,240 images. The outdoor scenes are selected from our own held-out test set, consisting of 1,040 images that are disjoint from the outdoor training set.
Note that the input field-of-view for the Laval Indoor test set is $50^\circ$ and other test sets use $90^\circ$.
For StyleLight [14] and IllumiDiff [17], we perform separate training on the outdoor scenes from our training set to obtain outdoor weights, while the indoor weights are taken from their provided models. StyleLight, IllumiDiff, and our method use the same outdoor train-test split.
For HDR metric computation only, we independently scale each evaluated HDR environment map so that the \(90\)th-percentile luminance of its central $50^\circ$ perspective crop is 0.8. This calibration is not part of the final output pipeline.
For both IllumiDiff [17] and our method, we use three fixed random seeds to generate three results for each input. We then rank the outputs by their dynamic range and select the middle one for evaluation.
We further analyze the same median-dynamic-range selection rule in an independent five-seed stress test in the supplementary material.

### 4.2. Quantitative Evaluation

We evaluate the performance of different methods using two types of images: rendered spheres with varying materials and predicted HDR environment maps.
We distinguish three related evaluation objectives. Visual realism concerns whether the generated panorama textures appear plausible, reflection quality concerns their support for glossy and mirror-object rendering, and light-source accuracy concerns the estimated source positions, colors, intensities, and dynamic range. Because out-of-view content is unobserved, its generated texture is a plausible completion rather than an exact reconstruction of the unseen scene.

For the sphere evaluations, similar to previous methods [6], we use Blender to render spheres with different roughness and metalness (diffuse, glossy, mirror). The renders are then tonemapped by the rendering engine. Since the sphere cannot occupy the entire image, we warp the rendered sphere into a square for perceptual metrics, as shown in Fig. 6. Given that the purpose of rendering spheres is to simulate human visual perception, pixel-wise evaluation is not always an accurate reflection of the visual effect. In addition to using RMSE and PSNR for pixel-wise evaluation, we also employ LPIPS [71], FID [72], and KID [73] for perceptual evaluation. The indoor and outdoor sphere evaluation results are shown in Table 1, where our method achieves the best results on most metrics.

**Table 1.** Rendering-based evaluation on test sets. Each metric is calculated for the rendering results of three different material spheres: D (diffuse), G (glossy), and M (mirror). $\uparrow$ indicates the higher the better and $\downarrow$ indicates the lower the better. The best results are marked in bold and the second best are underlined.

| Methods | RMSE\(\downarrow\) / D | RMSE\(\downarrow\) / G | RMSE\(\downarrow\) / M | PSNR\(\uparrow\) / D | PSNR\(\uparrow\) / G | PSNR\(\uparrow\) / M | LPIPS\(\downarrow\) / D | LPIPS\(\downarrow\) / G | LPIPS\(\downarrow\) / M | FID\(\downarrow\) / D | FID\(\downarrow\) / G | FID\(\downarrow\) / M | KID\(\downarrow\) / D | KID\(\downarrow\) / G | KID\(\downarrow\) / M |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Indoor test set** |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| Gardner'17 [50] | 0.225 | 0.257 | 0.287 | 13.78 | 12.01 | 11.05 | 0.293 | 0.436 | **0.523** | 40.36 | 75.31 | 198.08 | 36.47 | 66.32 | 183.13 |
| Garon'19 [12] | 0.252 | 0.298 | 0.285 | 12.55 | 10.60 | 10.99 | 0.345 | 0.489 | 0.574 | 113.36 | 129.31 | 260.46 | 159.43 | 135.99 | 230.48 |
| Gardner'19[11] | 0.302 | 0.304 | 0.327 | 11.06 | 10.57 | 9.92 | 0.376 | 0.468 | 0.562 | 86.88 | 155.71 | 311.63 | 128.16 | 156.84 | 348.42 |
| EMLight[6] | 0.214 | 0.255 | 0.275 | 14.14 | 12.06 | 11.43 | 0.268 | 0.468 | 0.545 | 66.15 | 52.37 | 185.80 | 60.61 | 37.34 | 163.37 |
| StyleLight[14] | 0.221 | 0.261 | 0.292 | 13.96 | 11.82 | 10.80 | 0.274 | 0.465 | 0.553 | 23.27 | 47.58 | 93.01 | 13.68 | 33.48 | 98.15 |
| Weber'22[41] | 0.299 | 0.297 | 0.285 | 11.34 | 10.81 | 11.10 | 0.367 | 0.479 | 0.537 | 91.54 | 51.47 | 109.77 | 152.52 | 127.35 | 143.09 |
| EverLight[15] | 0.200 | 0.242 | 0.277 | 14.96 | 12.53 | 11.27 | 0.227 | 0.431 | 0.541 | 42.16 | 35.81 | 94.31 | 27.76 | $\underline{17.19}$ | 97.69 |
| DiffusionLight[16] | 0.186 | **0.233** | **0.263** | $\underline{15.54}$ | 12.84 | $\underline{11.72}$ | 0.216 | **0.429** | 0.539 | $\underline{22.57}$ | 34.78 | 87.23 | $\underline{11.91}$ | 23.40 | 65.79 |
| IllumiDiff[17] | $\underline{0.177}$ | 0.238 | 0.268 | 15.04 | $\underline{12.85}$ | 11.57 | **0.204** | 0.445 | $\underline{0.530}$ | 25.23 | $\underline{26.10}$ | $\underline{46.82}$ | 15.00 | 19.67 | $\underline{34.37}$ |
| Ours | **0.171** | $\underline{0.235}$ | $\underline{0.265}$ | **15.62** | **12.87** | **11.73** | $\underline{0.207}$ | $\underline{0.431}$ | **0.523** | **19.82** | **25.88** | **39.56** | **10.54** | **15.04** | **25.76** |
| HEALPix only | 0.152 | 0.174 | 0.211 | 17.38 | 15.43 | 13.70 | 0.220 | 0.370 | 0.527 | 130.71 | 55.20 | 220.73 | 71.15 | 40.00 | 162.04 |
| w/o HEALPix | 0.205 | 0.226 | 0.238 | 14.41 | 13.14 | 12.62 | 0.266 | 0.402 | 0.471 | 59.34 | 21.35 | 40.90 | 49.53 | 14.23 | 25.16 |
| **Outdoor test set** |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| SOLD-Net [33] | 0.189 | 0.255 | 0.286 | 15.64 | 12.19 | 11.16 | 0.223 | 0.411 | 0.593 | 37.70 | 77.93 | 241.20 | $\underline{9.35}$ | 58.38 | 188.33 |
| StyleLight[14] | 0.156 | 0.206 | 0.241 | 17.57 | 14.11 | 12.63 | $\underline{0.158}$ | 0.330 | 0.483 | 34.06 | 53.63 | 151.31 | 10.81 | 43.77 | 122.37 |
| DiffusionLight[16] | 0.172 | 0.215 | 0.258 | 16.75 | 13.74 | 11.99 | 0.181 | $\underline{0.327}$ | 0.496 | $\underline{31.39}$ | 48.80 | 113.92 | 11.34 | 25.85 | 52.85 |
| IllumiDiff[17] | $\underline{0.140}$ | $\underline{0.189}$ | $\underline{0.233}$ | $\underline{17.95}$ | $\underline{14.74}$ | $\underline{12.89}$ | 0.168 | 0.342 | $\underline{0.475}$ | 38.38 | $\underline{33.81}$ | $\underline{72.10}$ | 22.86 | $\underline{13.10}$ | $\underline{31.20}$ |
| Ours | **0.120** | **0.156** | **0.197** | **19.58** | **16.76** | **14.58** | **0.144** | **0.264** | **0.403** | **27.38** | **28.20** | **58.33** | **8.37** | **10.31** | **27.50** |
| HEALPix only | 0.112 | 0.132 | 0.175 | 20.23 | 18.14 | 15.66 | 0.172 | 0.285 | 0.492 | 84.78 | 56.32 | 210.16 | 62.81 | 30.79 | 132.53 |
| w/o HEALPix | 0.134 | 0.181 | 0.214 | 18.27 | 15.35 | 13.77 | 0.173 | 0.309 | 0.435 | 54.16 | 30.66 | 63.39 | 38.33 | 16.26 | 27.83 |

![Figure 6: Illustration of metric calculation](/content/papers/TIP2026/pictures/eval_example.webp "layout:half")

**Figure 6.** Illustration of metric calculation. We evaluate three types of warped light probes (diffuse, glossy, and mirror) in sRGB space and HDR environment maps in linear and logarithmic spaces.

Notably, in the indoor scenes, diffusion-based methods, including DiffusionLight [16] and IllumiDiff [17], along with our method, consistently lead in rendering spheres with different materials. This indicates that richer and more realistic details not only benefit the rendering of specular objects but also help in learning more realistic color tones and lighting distributions.

Our method achieves consistently better FID and KID scores, indicating that the generated environment maps appear more realistic. Although DiffusionLight also produces spherical lighting probes, its FID and KID scores on specular objects are about twice as large as ours. This difference may arise from its iterative chrome-ball aggregation and exposure-bracketing pipeline [16], which can introduce mismatches with the target image. In contrast, our approach operates in a compressed latent space without additional aggregation, yielding more stable outputs with richer details. IllumiDiff attains overall performance similar to ours, but it still falls behind in lighting accuracy and texture richness. This limitation likely results from its inaccurate spherical Gaussian predictions and its overly smoothed estimates of anisotropic spherical Gaussians.

For evaluating environment maps, we select RMSE, RGB angular error, RMSLE and MALE computed in log space, and Angular Error to calculate the light source angular deviation. The indoor and outdoor evaluation results are shown in Table 2. Our method achieves optimal or near-optimal results on most metrics. Since the evaluation is based on HDR images, RMSE may exaggerate errors due to higher brightness values, while RMSLE and MALE, calculated in log space, mitigate this issue. This advantage in log space also indicates that our method handles dynamic range well.

**Table 2.** HDR environment map evaluation on indoor and outdoor test sets. RMSLE and MALE are calculated in logarithmic space. AE refers to Angular Error [9].

| Methods | RMSE\(\downarrow\) | RMSLE\(\downarrow\) | MALE\(\downarrow\) | RGB ang.$\downarrow$ | AE\(\downarrow\) |
| --- | --- | --- | --- | --- | --- |
| **Indoor test set** |  |  |  |  |  |
| Gardner'17 [50] | 12.036 | 0.525 | 0.289 | 13.72 | 61.90 |
| Garon'19 [12] | 8.567 | 0.494 | 0.244 | 14.03 | 63.49 |
| Gardner'19[11] | 17.614 | 0.662 | 0.372 | 11.19 | 45.52 |
| EMLight[6] | 8.702 | 0.469 | 0.250 | $\underline{11.06}$ | 53.77 |
| Weber'22[41] | 9.111 | 0.455 | 0.250 | 11.16 | 58.57 |
| StyleLight[14] | 10.239 | 0.497 | 0.270 | 13.83 | 50.99 |
| EverLight[15] | 8.400 | 0.457 | **0.235** | 13.74 | 48.85 |
| DiffusionLight[16] | **8.304** | 0.447 | 0.240 | 11.50 | 50.43 |
| IllumiDiff[17] | 8.871 | $\underline{0.444}$ | 0.240 | 11.97 | $\underline{43.93}$ |
| Ours | $\underline{8.364}$ | **0.438** | $\underline{0.237}$ | **10.73** | **40.50** |
| HEALPix only | 7.572 | 0.371 | 0.204 | 10.66 | 51.73 |
| w/o HEALPix | 16.687 | 0.511 | 0.241 | 10.47 | 47.51 |
| **Outdoor test set** |  |  |  |  |  |
| SOLD-Net [33] | 25.647 | 0.332 | 0.218 | 16.28 | 64.52 |
| StyleLight[14] | **10.147** | $\underline{0.259}$ | $\underline{0.167}$ | 11.56 | 53.57 |
| DiffusionLight[16] | 11.369 | 0.393 | 0.249 | 19.21 | 51.42 |
| IllumiDiff[17] | $\underline{10.356}$ | 0.266 | 0.172 | $\underline{11.14}$ | $\underline{45.20}$ |
| Ours | 10.602 | **0.242** | **0.130** | **10.31** | **37.02** |
| HEALPix only | 10.457 | 0.187 | 0.111 | 7.96 | 41.30 |
| w/o HEALPix | 14.689 | 0.296 | 0.165 | 9.13 | 40.09 |

Our method significantly outperforms others in the Angular Error metric, reflecting the accuracy of our light source prediction. For indoor results, we are on par with DiffusionLight [16] and IllumiDiff [17], while we achieve superior performance on outdoor scenes. We believe this is because our HEALPix-based lighting representation better fits the full scene distribution. Additionally, outdoor data tends to have simpler structure and light source distribution, making it easier to learn patterns.

### 4.3. Qualitative Evaluation

We present the predicted environment maps and corresponding rendering results of each method on indoor and outdoor test sets, and in-the-wild images, along with visualizations of object insertion. We place three types of objects with different materials on a beige planar surface and focus the visual comparison on light source position, shadow direction, highlight sharpness, mirror reflection, and tone consistency.

Fig. 7 shows the results for indoor scenes. Benefiting from the generative capability of diffusion models, both IllumiDiff [17] and our method produce the most realistic environment maps. DiffusionLight [16], due to the nature of its lighting probes, exhibits missing and distorted regions, though its color distribution is closest to the input.
Methods based on GANs, such as EverLight [15], StyleLight [14], Weber *et al.* [41], and EMLight [6], suffer from significant blurring and structural inconsistencies. Methods like Gardner *et al.* [50], Garon *et al.* [12], and Gardner *et al.* [11] lack texture details, leading to inferior rendering for glossy and mirror objects. Among them, Garon *et al.* [12] use a spherical harmonics representation and fail to produce noticeable shadows, while Gardner *et al.* [11] use a few spherical Gaussians and show unstable predictions for dominant light source positions.

![Figure 7: Qualitative comparison of our method against other state-of-the-art methods on indoor scenes](/content/papers/TIP2026/pictures/compare_spheres_indoor.webp)

**Figure 7.** Qualitative comparison of our method against other state-of-the-art methods on indoor scenes. Each scene includes input, GT, and the results rendered by different methods. The estimated illumination maps are displayed below the corresponding rendering results.

Fig. 8 presents the results for outdoor scenes. Our method accurately reconstructs the illumination distribution, especially when direct sunlight appears in the input image (second row). In contrast, StyleLight [14], DiffusionLight [16], and IllumiDiff [17] lack designs tailored for outdoor lighting and show a lower dynamic range compared to SOLD-Net [33], which explicitly models sunlight.
Fig. 9 shows the results on in-the-wild images, including both indoor and outdoor scenes. Apart from a slight tone shift relative to the input, our method maintains higher stability and plausibility in predicting texture details and illumination distribution.

![Figure 8: Qualitative comparison on outdoor scenes.](/content/papers/TIP2026/pictures/compare_spheres_outdoor.webp)

**Figure 8.** Qualitative comparison on outdoor scenes.

![Figure 9: Qualitative comparison on in-the-wild images.](/content/papers/TIP2026/pictures/compare_spheres_wild.webp "layout:half")

**Figure 9.** Qualitative comparison on in-the-wild images.

Fig. 10 demonstrates the object insertion results. We embed reflective objects into several indoor scenes, outdoor environments, and in-the-wild images. Our method achieves realistic rendering effects for embedded objects in most cases, demonstrating clear advantages in tone consistency compared with IllumiDiff [17] and StyleLight [14], as well as superior shadow rendering compared with DiffusionLight [16].

![Figure 10: Comparison of rendering results for embedded 3D objects using illumination panoramas estimated by different methods.](/content/papers/TIP2026/pictures/insertion.webp)

**Figure 10.** Comparison of rendering results for embedded 3D objects using illumination panoramas estimated by different methods.

### 4.4. Ablation Study

We conduct an ablation study to analyze the effectiveness of our model design in detail.

#### 4.4.1. Network Design

To investigate how network design influences the prediction results, we construct two variants: predicting only the HEALPix lighting and generating HDR panoramas without HEALPix lighting control.
For the HEALPix-only variant, we set $N_{side}$ to 16 and directly convert the predicted HEALPix lighting into a panorama.
For the without-HEALPix variant, we retain only the single control stream by removing the HEALPix guidance, and train the model for 10 epochs using both $\mathcal{L}_{\text{diff}}$ and $\mathcal{L}_{\text{stat}}$.
We evaluate these variants in Table 1 and Table 2. We can see that both modules, when used independently, lead to a significant performance drop.
As illustrated in Fig. 11, the illumination predicted using only the HEALPix lighting appears noticeably blurred, while the panoramas generated without HEALPix guidance exhibit random and unstable light source positions.

![Figure 11: Ablation study on the HEALPix guidance.](/content/papers/TIP2026/pictures/ablation-pano.webp "layout:half")

**Figure 11.** Ablation study on the HEALPix guidance.

#### 4.4.2. Role of HEALPix Guidance

We separately evaluate HEALPix as a spherical representation and as dense diffusion guidance. For the representation comparison, we fit HDR illumination using SH, SG, a downsampled equirectangular map, and HEALPix at comparable parameter scales. As summarized in Table 3, HEALPix avoids polar distortion and better preserves compact light sources.

**Table 3.** Fitting comparison of spherical illumination representations.

| Methods | RMSE\(\downarrow\) | RMSLE\(\downarrow\) | MALE\(\downarrow\) | RGB ang.$\downarrow$ |
| --- | --- | --- | --- | --- |
| SH\(_{rank=55}\) | 1.325 | 0.100 | 0.035 | 2.53 |
| SG\(_{N=3072}\) | $\underline{1.216}$ | $\underline{0.085}$ | 0.032 | 1.82 |
| Downsample\(_{80\times40}\) | 1.254 | 0.087 | $\underline{0.029}$ | $\underline{1.77}$ |
| HEALPix\(_{Nside=16}\) | **1.203** | **0.080** | **0.027** | **1.63** |

For the condition-map comparison, we convert all condition representations into reprojected condition maps and train the corresponding models for 30k steps. We use approximately matched control-network structures and parameter counts for all variants. Fig. 12 shows that HEALPix provides more stable light-source structures and tones, indicating that its benefit is not explained by condition density alone.

![Figure 12: Condition-map ablation with approximately matched network structures and parameter counts.](/content/papers/TIP2026/pictures/ablation-healpix-sg-sh-down.webp "layout:half")

**Figure 12.** Condition-map ablation with approximately matched network structures and parameter counts.

#### 4.4.3. $N_{side}$ of HEALPix

The $N_{side}$ parameter determines the spatial resolution of HEALPix, where a higher $N_{side}$ encodes richer high-frequency illumination details. We set $N_{side}$ to 8, 16, and 32 to explore its inherent capability in representing illumination.
When training with different $N_{side}$ values, we adjust the fully connected layers so that the output of ConvNeXt [66] matches the corresponding multiple of $N_{side}$.
As shown in Table 4, $N_{side}$ = 16 achieves the most balanced performance.
The visual results in Fig. 13 indicate that when $N_{side} = 8$, the low-frequency components dominate and often bias the prediction of the main light source. Settings of $N_{side} = 16$ and $32$ capture finer high-frequency details. Although $N_{side} = 32$ produces more diverse light sources, it exhibits higher instability.
To minimize the degradation of guidance accuracy caused by HEALPix prediction errors, we adopt $N_{side}$ = 16 as the guiding resolution for panorama generation.

**Table 4.** Ablation study on $N_{side}$ of HEALPix.

| Scene | $N_{side}$ | RMSLE\(\downarrow\) | MALE\(\downarrow\) | RGB ang.$\downarrow$ | AE\(\downarrow\) |
| --- | --- | --- | --- | --- | --- |
| Indoor | 8 | 0.376 | 0.211 | 11.46 | 55.78 |
| Indoor | 16 | **0.371** | **0.204** | **10.66** | 51.73 |
| Indoor | 32 | 0.387 | 0.216 | 11.19 | **44.95** |
| Outdoor | 8 | 0.196 | 0.120 | 10.13 | 42.00 |
| Outdoor | 16 | **0.187** | **0.111** | **7.96** | **41.30** |
| Outdoor | 32 | 0.231 | 0.145 | 11.00 | 43.84 |

![Figure 13: Ablation study on the HEALPix resolution .](/content/papers/TIP2026/pictures/ablation-nside.webp "layout:half")

**Figure 13.** Ablation study on the HEALPix resolution $N_{side}$.

#### 4.4.4. Control of HEALPix

As shown in Fig. 14, HEALPix demonstrates strong controllability. By applying brightness scaling or pixel shifts to the HEALPix map, the diffusion model can generate panoramas that correspond to the modified illumination, even though such augmentations are not explicitly introduced during training.
Moreover, adjusting the brightness of pixels corresponding to light sources in the HEALPix map naturally guides the diffusion model to produce panoramas with higher dynamic range, offering a straightforward approach for illumination editing.

![Figure 14: Ablation study on the control of HEALPix map.](/content/papers/TIP2026/pictures/ablation-healpix.webp "layout:half")

**Figure 14.** Ablation study on the control of HEALPix map.

#### 4.4.5. CLIP Condition

We compare the original CLIP image condition with a zero embedding and an embedding from an unrelated outdoor image. As shown in Fig. 15, CLIP mainly controls high-level scene semantics and global style, while HEALPix remains the primary constraint on light-source distribution.

![Figure 15: Ablation study on the CLIP image condition.](/content/papers/TIP2026/pictures/ablation-clip.webp "layout:half")

**Figure 15.** Ablation study on the CLIP image condition.

#### 4.4.6. HDR Compression

We compare four HDR-domain strategies: linear HDR with value scaling, logarithmic compression [29], PQ compression [59], and our PQ+CDF mapping. For a fair comparison, we fine-tune the complete pipeline for every variant under the same setting and use ground-truth HEALPix conditions during both training and inference. Table 5 and Fig. 16 show that PQ is competitive on several reconstruction metrics, while PQ+CDF produces more stable exposure and fewer abnormal highlights during diffusion generation. This confirms that CDF matching benefits the complete training and sampling pipeline rather than only Gaussianizing the compressed distribution.

**Table 5.** Ablation study on HDR compression.

| Scene | Methods | RMSE\(\downarrow\) | RMSLE\(\downarrow\) | MALE\(\downarrow\) | RGB ang.$\downarrow$ |
| --- | --- | --- | --- | --- | --- |
| Indoor | Linear | 4.68 | 0.313 | 0.204 | 13.41 |
| Indoor | Log. | 7.31 | 0.177 | **0.081** | **7.26** |
| Indoor | PQ | **3.86** | **0.176** | 0.087 | 8.90 |
| Indoor | PQ+CDF | 4.47 | 0.204 | 0.083 | 7.47 |
| Outdoor | Linear | 0.569 | 0.251 | 0.183 | 11.35 |
| Outdoor | Log. | 1.16 | 0.200 | 0.112 | 9.29 |
| Outdoor | PQ | 0.418 | 0.150 | 0.088 | 9.69 |
| Outdoor | PQ+CDF | **0.388** | **0.130** | **0.071** | **7.67** |

![Figure 16: Ablation study of HDR compression strategies.](/content/papers/TIP2026/pictures/ablation-cdf.webp "layout:half")

**Figure 16.** Ablation study of HDR compression strategies.

### 4.5. Inverse tone mapping

We fully leverage the pretrained VAE to reconstruct HDR panoramas from LDR inputs. We assume that the LDR input images are in the PQ-encoded space (i.e., already processed by Eq. (3)), and the remaining components of the pipeline in Fig. 5 are then applied to produce pseudo inputs. Specifically, we use compressed HDR panoramas as supervision and fine-tune the decoder of the VAE initialized from LDM-8 (KL) weights [19] for 30k steps with a learning rate of $10^{-5}$.
As shown in Fig. 17, our method successfully restores high-intensity light sources in both indoor and outdoor scenes, producing rendered results with clear and realistic shadows.
However, some fine details in the panoramas are still lost.
Future work may address this limitation by training on a larger-scale dataset or exploring more effective fine-tuning strategies.

![Figure 17: Our HDR compression method can also realize inverse tone mapping through a fine-tuned VAE.](/content/papers/TIP2026/pictures/hdr_recon.webp "layout:half")

**Figure 17.** Our HDR compression method can also realize inverse tone mapping through a fine-tuned VAE.

### 4.6. Inference Cost

We profile the inference cost on a single GeForce RTX 3090 with CUDA, batch size 1, a $224\times224$ input image, $N_{side}=16$, condition width 512, 24-step DDIM sampling, and one generated candidate. The profiler uses 10 warmup runs and 100 repeated runs. Table 6 reports the measured GPU time, parameter count, and FLOPs following the cost report.

**Table 6.** Model size and computational cost for single candidate inference.

| Module | GPU Time (ms) | Params (M) | FLOPs (G) |
| --- | --- | --- | --- |
| HEALPix U-Net | 24.38 | 118.96 | 35.94 |
| CIDM | 4002.98 | 1404.48 | 1872.6 |
| Total | 4027.36 | 1523.44 | 1908.54 |

## 5. Limitations

**Ambiguity in unobserved regions**. Reconstructing a full environment map from a single limited-FOV image is inherently under-constrained. Although HEALPix guidance improves the global lighting distribution, geometry and texture outside the observed field of view are generated from learned priors and may be plausible rather than scene-faithful.

**Training limited to horizontal views**. Our training dataset contains only input images with a horizontal field-of-view of 90°, since non-horizontal views cause distortions across the panorama, requiring a larger dataset to learn the projection variations. As illustrated in Fig. 18, our method interprets such inputs as horizontal views during processing.

![Figure 18: Limitation: We approximate spatial variability by using cropped local image regions as input, but this does not ensure spatial consistency.](/content/papers/TIP2026/pictures/limitation-sv.webp "layout:half")

**Figure 18.** Limitation: We approximate spatial variability by using cropped local image regions as input, but this does not ensure spatial consistency.

**Lack of spatial variation support**. The predicted illumination corresponds to the camera’s position, namely the center of the spherical projection used for the panorama. This design limits its applicability for objects placed near light sources or within occluded regions. As shown in Fig. 18, we approximate spatially varying illumination by reducing the input field-of-view and modifying the subsequent warping step.

## 6. Conclusion and Future Work

In this paper, we have presented Illumination Explorer, a unified illumination estimation framework that is capable of reconstructing HDR panoramic lighting from a single limited-FOV input image for both indoor and outdoor scenes.
By introducing the HEALPix-based spherical pixel representation, our method provides a compact yet expressive formulation that captures both global illumination distribution and local high-frequency details.
Building upon this representation, we further employ a conditional illumination diffusion process that utilizes pretrained diffusion models as generative priors to synthesize realistic panoramic environment maps with rich texture and accurate light distributions.
In addition, our HDR compression–decompression strategy can effectively map HDR panoramas into a Gaussian-distributed latent space, enabling stable training of the diffusion model while maintaining high-fidelity reconstruction of dynamic range.
Extensive experiments demonstrate that Illumination Explorer achieves state-of-the-art illumination estimation performance, producing realistic reflections and rendering effects across diverse material types and lighting conditions.

For future work, we aim to refine HEALPix estimation by adopting larger or more specialized backbones for spherical pixel prediction to improve precision and generalization.
To enhance high-frequency texture generation, we will explore how illumination details can be directly synthesized within the HEALPix domain, enabling finer spatial coherence across the panorama.
Finally, we intend to achieve spatially consistent 3D lighting by incorporating depth cues and geometry priors, enabling broader applications in augmented reality and immersive visual computing. Also, we will further extend our method to the video illumination estimation task.

## Acknowledgments

This work is partially supported by the National Natural Science Foundation of China (No. 62372336, 62372339), the Key Research and Development Program for Technological Innovation Project of Hubei Province (No. 2025BAB020) and the Fundamental Research Funds for the Central Universities (2042026kf0016).

## References

[1] Einabadi, Farshad; Guillemaut, Jean-Yves; Hilton, Adrian. **Deep neural models for illumination estimation and relighting: A survey.** *Computer Graphics Forum*, 40, 6, 315–331, 2021.

[2] Sengupta, Soumyadip; Gu, Jinwei; Kim, Kihwan; Liu, Guilin; Jacobs, David W; Kautz, Jan. **Neural inverse rendering of an indoor scene from a single image.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 8598–8607, 2019.

[3] Liu, Daquan; Long, Chengjiang; Zhang, Hongpan; Yu, Hanning; Dong, Xinzhi; Xiao, Chunxia. **Arshadowgan: Shadow generative adversarial network for augmented reality in single light scenes.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 8139–8148, 2020.

[4] Song, Shuran; Funkhouser, Thomas. **Neural illumination: Lighting prediction for indoor environments.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 6918–6926, 2019.

[5] Srinivasan, Pratul P; Mildenhall, Ben; Tancik, Matthew; Barron, Jonathan T; Tucker, Richard; Snavely, Noah. **Lighthouse: Predicting lighting volumes for spatially-coherent illumination.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 8080–8089, 2020.

[6] Zhan, Fangneng; Zhang, Changgong; Yu, Yingchen; Chang, Yuan; Lu, Shijian; Ma, Feiying; Xie, Xuansong. **Emlight: Lighting estimation via spherical distribution approximation.** *Proceedings of the AAAI Conference on Artificial Intelligence*, 35, 4, 3287–3295, 2021.

[7] Bao, Zhongyun; Long, Chengjiang; Fu, Gang; Liu, Daquan; Li, Yuanzhen; Wu, Jiaming; Xiao, Chunxia. **Deep image-based illumination harmonization.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 18542–18551, 2022.

[8] Cheng, Haojie; Xu, Chunxiao; Wang, Jiajun; Chen, Zhenxin; Zhao, Lingxiao. **Fast and Accurate Illumination Estimation Using LDR Panoramic Images for Realistic Rendering.** *IEEE Transactions on Visualization and Computer Graphics*, 2022.

[9] Somanath, Gowri; Kurz, Daniel. **HDR environment map estimation for real-time augmented reality.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 11298–11306, 2021.

[10] Akimoto, Naofumi; Matsuo, Yuhi; Aoki, Yoshimitsu. **Diverse plausible 360-degree image outpainting for efficient 3dcg background creation.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 11441–11450, 2022.

[11] Gardner, Marc-André; Hold-Geoffroy, Yannick; Sunkavalli, Kalyan; Gagné, Christian; Lalonde, Jean-François. **Deep parametric indoor lighting estimation.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 7175–7183, 2019.

[12] Garon, Mathieu; Sunkavalli, Kalyan; Hadap, Sunil; Carr, Nathan; Lalonde, Jean-François. **Fast spatially-varying indoor lighting estimation.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 6908–6917, 2019.

[13] Liang, Ruofan; Gojcic, Zan; Nimier-David, Merlin; Acuna, David; Vijaykumar, Nandita; Fidler, Sanja; Wang, Zian. **Photorealistic object insertion with diffusion-guided inverse rendering.** *European Conference on Computer Vision*, 446–465, 2024.

[14] Wang, Guangcong; Yang, Yinuo; Loy, Chen Change; Liu, Ziwei. **Stylelight: Hdr panorama generation for lighting estimation and editing.** *European conference on computer vision*, 477–492, 2022.

[15] Dastjerdi, Mohammad Reza Karimi; Eisenmann, Jonathan; Hold-Geoffroy, Yannick; Lalonde, Jean-François. **Everlight: Indoor-outdoor editable hdr lighting estimation.** *Proceedings of the IEEE/CVF international conference on computer vision*, 7420–7429, 2023.

[16] Phongthawee, Pakkapon; Chinchuthakun, Worameth; Sinsunthithet, Nontaphat; Jampani, Varun; Raj, Amit; Khungurn, Pramook; Suwajanakorn, Supasorn. **Diffusionlight: Light probes for free by painting a chrome ball.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 98–108, 2024.

[17] Shen, Shiyuan; Bao, Zhongyun; Xu, Wenju; Xiao, Chunxia. **Illumidiff: indoor illumination estimation from a single image with diffusion model.** *IEEE transactions on visualization and computer graphics*, 2025.

[18] Gorski, Krzysztof M; Hivon, Eric; Banday, Anthony J; Wandelt, Benjamin D; Hansen, Frode K; Reinecke, Martin; Bartelmann, Matthias. **HEALPix: A framework for high-resolution discretization and fast analysis of data distributed on the sphere.** *The Astrophysical Journal*, 622, 2, 759, 2005.

[19] Rombach, Robin; Blattmann, Andreas; Lorenz, Dominik; Esser, Patrick; Ommer, Björn. **High-resolution image synthesis with latent diffusion models.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 10684–10695, 2022.

[20] Zhang, Lvmin; Rao, Anyi; Agrawala, Maneesh. **Adding conditional control to text-to-image diffusion models.** *Proceedings of the IEEE/CVF international conference on computer vision*, 3836–3847, 2023.

[21] Radford, Alec; Kim, Jong Wook; Hallacy, Chris; Ramesh, Aditya; Goh, Gabriel; Agarwal, Sandhini; Sastry, Girish; Askell, Amanda; Mishkin, Pamela; Clark, Jack; others. **Learning transferable visual models from natural language supervision.** *International conference on machine learning*, 8748–8763, 2021.

[22] Chen, Zhaoxi; Wang, Guangcong; Liu, Ziwei. **Text2light: Zero-shot text-driven hdr panorama generation.** *ACM Transactions on Graphics (TOG)*, 41, 6, 1–16, 2022.

[23] Zheng, Hongsheng; Bao, Zhongyun; Fu, Gang; Jiao, Xuze; Xiao, Chunxia. **PHR-DIFF: Portrait Highlights Removal via Patch-aware Diffusion Model.** *Proceedings of the AAAI Conference on Artificial Intelligence*, 39, 10, 10555–10563, 2025.

[24] Yu, Jiangjian; Zhang, Ling; Zhang, Qing; Zhang, Qifei; Zhou, Daiguo; Liang, Chao; Xiao, Chunxia. **Portrait shadow removal using context-aware illumination restoration network.** *IEEE Transactions on Image Processing*, 34, 1–15, 2025. [https://doi.org/10.1109/TIP.2024.3497802](https://doi.org/10.1109/TIP.2024.3497802)

[25] Zhou, Jing; Yu, Ziqi; Bao, Zhongyun; Fu, Gang; He, Weilei; Liang, Chao; Xiao, Chunxia. **Foreground harmonization and shadow generation for composite image.** *Proceedings of the 32nd ACM International Conference on Multimedia*, 8267–8276, 2024.

[26] Bao, Zhongyun; Fu, Gang; Sun, Jianchi; Zhou, Jing; Yu, Ziqi; Xiao, Chunxia. **I 2HDiffuser: Image Illumination Harmonization Meets the Diffusion Model.** *Proceedings of the 33rd ACM International Conference on Multimedia*, 1627–1636, 2025.

[27] Choi, JunYong; Sagong, Min-cheol; Lee, SeokYeong; Jung, Seung-Won; Kim, Ig-Jae; Cho, Junghyun. **Channel-wise Noise Scheduled Diffusion for Inverse Rendering in Indoor Scenes.** *Proceedings of the Computer Vision and Pattern Recognition Conference*, 5773–5782, 2025.

[28] Li, Zhengqin; Shafiei, Mohammad; Ramamoorthi, Ravi; Sunkavalli, Kalyan; Chandraker, Manmohan. **Inverse rendering for complex indoor scenes: Shape, spatially-varying lighting and svbrdf from a single image.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 2475–2484, 2020.

[29] Lyu, Linjie; Tewari, Ayush; Habermann, Marc; Saito, Shunsuke; Zollhöfer, Michael; Leimkühler, Thomas; Theobalt, Christian. **Diffusion posterior illumination for ambiguity-aware inverse rendering.** *ACM Transactions on Graphics (TOG)*, 42, 6, 1–14, 2023.

[30] Hosek, Lukas; Wilkie, Alexander. **An analytic model for full spectral sky-dome radiance.** *ACM Transactions on Graphics (TOG)*, 31, 4, 1–9, 2012.

[31] Hold-Geoffroy, Yannick; Sunkavalli, Kalyan; Hadap, Sunil; Gambaretto, Emiliano; Lalonde, Jean-François. **Deep outdoor illumination estimation.** *Proceedings of the IEEE conference on computer vision and pattern recognition*, 7312–7321, 2017.

[32] Zhang, Jinsong; Sunkavalli, Kalyan; Hold-Geoffroy, Yannick; Hadap, Sunil; Eisenman, Jonathan; Lalonde, Jean-François. **All-weather deep outdoor lighting estimation.** *Proceedings of the IEEE/CVF conference on Computer Vision and Pattern Recognition*, 10158–10166, 2019.

[33] Tang, Jiajun; Zhu, Yongjie; Wang, Haoyu; Chan, Jun Hoong; Li, Si; Shi, Boxin. **Estimating spatially-varying lighting in urban scenes with disentangled representation.** *European Conference on Computer Vision*, 454–469, 2022.

[34] Lee, Haebom; Homeyer, Christian; Herzog, Robert; Rexilius, Jan; Rother, Carsten. **Spatio-temporal outdoor lighting aggregation on image sequences using transformer networks.** *International Journal of Computer Vision*, 131, 4, 1060–1072, 2023.

[35] Tsai, Yu-Ting; Shih, Zen-Chung. **All-frequency precomputed radiance transfer using spherical radial basis functions and clustered tensor approximation.** *ACM Transactions on graphics (TOG)*, 25, 3, 967–976, 2006.

[36] Zhao, Yiqin; Guo, Tian. **Pointar: Efficient lighting estimation for mobile augmented reality.** *European Conference on Computer Vision*, 678–693, 2020.

[37] Liu, Celong; Wang, Lingyu; Li, Zhong; Quan, Shuxue; Xu, Yi. **Real-time lighting estimation for augmented reality via differentiable screen-space rendering.** *IEEE Transactions on Visualization and Computer Graphics*, 29, 4, 2132–2145, 2022.

[38] Wang, Jiaping; Ren, Peiran; Gong, Minmin; Snyder, John; Guo, Baining. **All-frequency rendering of dynamic, spatially-varying reflectance.** *ACM Transactions on Graphics (TOG)*, 28, 5, 1–10, 2009.

[39] Zhan, Fangneng; Yu, Yingchen; Zhang, Changgong; Wu, Rongliang; Hu, Wenbo; Lu, Shijian; Ma, Feiying; Xie, Xuansong; Shao, Ling. **Gmlight: Lighting estimation via geometric distribution approximation.** *IEEE Transactions on Image Processing*, 31, 2268–2278, 2022.

[40] Bai, Jiayang; Guo, Jie; Wang, Chenchen; Chen, Zhenyu; He, Zhen; Yang, Shan; Yu, Piaopiao; Zhang, Yan; Guo, Yanwen. **Deep graph learning for spatially-varying indoor lighting prediction.** *Science China Information Sciences*, 66, 3, 132106, 2023.

[41] Weber, Henrique; Garon, Mathieu; Lalonde, Jean-François. **Editable indoor lighting estimation.** *Computer Vision–ECCV 2022: 17th European Conference, Tel Aviv, Israel, October 23–27, 2022, Proceedings, Part VI*, 677–692, 2022.

[42] Xu, Kun; Sun, Wei-Lun; Dong, Zhao; Zhao, Dan-Yong; Wu, Run-Dong; Hu, Shi-Min. **Anisotropic spherical gaussians.** *ACM Transactions on Graphics (TOG)*, 32, 6, 1–11, 2013.

[43] Zhao, Junhong; Xue, Bing; Zhang, Mengjie. **Anisotropic Spherical Gaussians Lighting Priors for Indoor Environment Map Estimation.** *IEEE Transactions on Image Processing*, 2025.

[44] Xu, Jun-Peng; Zuo, Chenyu; Zhang, Fang-Lue; Wang, Miao. **Rendering-aware HDR environment map prediction from a single image.** *Proceedings of the AAAI Conference on Artificial Intelligence*, 36, 3, 2857–2865, 2022.

[45] Zhao, Junhong; Xue, Bing; Zhang, Mengjie. **SALENet: Structure-Aware Lighting Estimations From a Single Image for Indoor Environments.** *IEEE Transactions on Image Processing*, 2024.

[46] Zhan, Fangneng; Zhang, Changgong; Hu, Wenbo; Lu, Shijian; Ma, Feiying; Xie, Xuansong; Shao, Ling. **Sparse needlets for lighting estimation with spherical transport loss.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 12830–12839, 2021.

[47] Wang, Zian; Philion, Jonah; Fidler, Sanja; Kautz, Jan. **Learning indoor inverse rendering with 3d spatially-varying lighting.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 12538–12547, 2021.

[48] Li, Zhengqin; Yu, Li; Okunev, Mikhail; Chandraker, Manmohan; Dong, Zhao. **Spatiotemporally Consistent HDR Indoor Lighting Estimation.** *ACM Transactions on Graphics*, 2023.

[49] Shen, Shiyuan; Bao, Zhongyun; Ding, Hong; Xu, Wenju; Lai, Tenghui; Xiao, Chunxia. **STGlight: Online Indoor Lighting Estimation via Spatio-Temporal Gaussian Fusion.** *ACM Transactions on Graphics (TOG)*, 44, 6, 1–14, 2025.

[50] Gardner, Marc-André; Sunkavalli, Kalyan; Yumer, Ersin; Shen, Xiaohui; Gambaretto, Emiliano; Gagné, Christian; Lalonde, Jean-François. **Learning to predict indoor illumination from a single image.** *ACM Transactions on Graphics (TOG)*, 36, 6, 1–14, 2017.

[51] Park, Jinwoo; Park, Hunmin; Yoon, Sung-Eui; Woo, Woontack. **Physically-inspired deep light estimation from a homogeneous-material object for mixed reality lighting.** *IEEE transactions on visualization and computer graphics*, 26, 5, 2002–2011, 2020.

[52] Chalmers, Andrew; Zhao, Junhong; Medeiros, Daniel; Rhee, Taehyun. **Reconstructing reflection maps using a stacked-CNN for mixed reality rendering.** *IEEE Transactions on Visualization and Computer Graphics*, 27, 10, 4073–4084, 2020.

[53] LeGendre, Chloe; Ma, Wan-Chun; Fyffe, Graham; Flynn, John; Charbonnel, Laurent; Busch, Jay; Debevec, Paul. **Deeplight: Learning illumination for unconstrained mobile mixed reality.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 5918–5928, 2019.

[54] Bai, Jiayang; He, Zhen; Yang, Shan; Guo, Jie; Chen, Zhenyu; Zhang, Yan; Guo, Yanwen. **Local-to-global panorama inpainting for locale-aware indoor lighting prediction.** *IEEE Transactions on Visualization and Computer Graphics*, 29, 11, 4405–4416, 2023.

[55] Ho, Jonathan; Jain, Ajay; Abbeel, Pieter. **Denoising diffusion probabilistic models.** *Advances in neural information processing systems*, 33, 6840–6851, 2020.

[56] Podell, Dustin; English, Zion; Lacey, Kyle; Blattmann, Andreas; Dockhorn, Tim; Müller, Jonas; Penna, Joe; Rombach, Robin. **SDXL: Improving Latent Diffusion Models for High-Resolution Image Synthesis.** *The Twelfth International Conference on Learning Representations*, 2023.

[57] Liang, Ruofan; He, Kai; Gojcic, Zan; Gilitschenski, Igor; Fidler, Sanja; Vijaykumar, Nandita; Wang, Zian. **LuxDiT: Lighting Estimation with Video Diffusion Transformer.** *Advances in Neural Information Processing Systems*, 2025.

[58] Zhao, Yiqin; Dasari, Mallesham; Guo, Tian. **Clear: Robust context-guided generative lighting estimation for mobile augmented reality.** *Proceedings of the ACM on Interactive, Mobile, Wearable and Ubiquitous Technologies*, 9, 3, 1–26, 2025.

[59] Lin, Min-Hui; Reddy, Mahesh; Berger, Guillaume; Sarkis, Michel; Porikli, Fatih; Bi, Ning. **EdgeRelight360: Text-Conditioned 360-Degree HDR Image Generation for Real-Time On-Device Video Portrait Relighting.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 831–840, 2024.

[60] Yu, Hanning; Liu, Wentao; Long, Chengjiang; Dong, Bo; Zou, Qin; Xiao, Chunxia. **Luminance attentive networks for HDR image and panorama reconstruction.** *Computer Graphics Forum*, 40, 7, 181–192, 2021.

[61] Santos, Marcel Santana; Ren, Tsang Ing; Kalantari, Nima Khademi. **Single image HDR reconstruction using a CNN with masked features and perceptual loss.** *ACM Transactions on Graphics (TOG)*, 39, 4, 80–1, 2020.

[62] Wang, Chao; Xia, Zhihao; Leimkuhler, Thomas; Myszkowski, Karol; Zhang, Xuaner. **LEDiff: Latent Exposure Diffusion for HDR Generation.** *Proceedings of the Computer Vision and Pattern Recognition Conference*, 453–464, 2025.

[63] Bolduc, Christophe; Hold-Geoffroy, Yannick; Lalonde, Jean-François. **GaSLight: Gaussian Splats for Spatially-Varying Lighting in HDR.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 29120–29130, 2025.

[64] Li, Mengtian; Guo, Jie; Cui, Xiufen; Pan, Rui; Guo, Yanwen; Wang, Chenchen; Yu, Piaopiao; Pan, Fei. **Deep spherical gaussian illumination estimation for indoor scene.** *Proceedings of the 1st ACM International Conference on Multimedia in Asia*, 1–6, 2019.

[65] Ronneberger, Olaf; Fischer, Philipp; Brox, Thomas. **U-net: Convolutional networks for biomedical image segmentation.** *International Conference on Medical image computing and computer-assisted intervention*, 234–241, 2015.

[66] Liu, Zhuang; Mao, Hanzi; Wu, Chao-Yuan; Feichtenhofer, Christoph; Darrell, Trevor; Xie, Saining. **A convnet for the 2020s.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 11976–11986, 2022.

[67] Krachmalnicoff, Nicoletta; Tomasi, Maurizio. **Convolutional neural networks on the HEALPix sphere: a pixel-based algorithm and its application to CMB data analysis.** *Astronomy &Astrophysics*, 628, A129, 2019.

[68] Society of Motion Picture; Television Engineers. **High Dynamic Range Electro-Optical Transfer Function of Mastering Reference Displays.** 2014.

[69] Hold-Geoffroy, Yannick; Athawale, Akshaya; Lalonde, Jean-François. **Deep sky modeling for single image outdoor lighting estimation.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 6927–6935, 2019.

[70] Loshchilov, Ilya; Hutter, Frank. **Decoupled Weight Decay Regularization.** *International Conference on Learning Representations*, 2019.

[71] Zhang, Richard; Isola, Phillip; Efros, Alexei A; Shechtman, Eli; Wang, Oliver. **The unreasonable effectiveness of deep features as a perceptual metric.** *Proceedings of the IEEE conference on computer vision and pattern recognition*, 586–595, 2018.

[72] Heusel, Martin; Ramsauer, Hubert; Unterthiner, Thomas; Nessler, Bernhard; Hochreiter, Sepp. **Gans trained by a two time-scale update rule converge to a local nash equilibrium.** *Advances in neural information processing systems*, 30, 2017.

[73] Lucic, Mario; Kurach, Karol; Michalski, Marcin; Gelly, Sylvain; Bousquet, Olivier. **Are gans created equal? a large-scale study.** *Advances in neural information processing systems*, 31, 2018.

## Supplementary Material

### S1. More Implementation Details

#### S1.1. HEALPix Mapping

HEALPix supports two orderings: RING indexes pixels along iso-latitude rings, whereas NESTED orders pixels via a quad-tree for fast hierarchical lookups [S1]. We adopt RING for feature storage and convolutional neighborhoods, while using explicit RING–NESTED conversion to construct hierarchical parent–child mappings. We show in Fig. S1 the visualization of the RING and NESTED indexing schemes for different $N_{\mathrm{pix}}$ values. RING ordering follows iso-latitude scanlines, which provides a convenient layout for visualizing spherical features alongside row-major rectangular images.

![Figure S1: HEALPix RING and NESTED indexing for resolutions 8, 16 and 32, with pixel indices and color scales.](/content/papers/TIP2026/pictures_supp/figure-01.webp "layout:half")

**Figure S1.** Visual comparison of HEALPix RING and NESTED indexing schemes. The three rows correspond to $N_{\mathrm{side}}\in\{8,16,32\}$, respectively. Pixel labels show the pixel index and the total number of pixels.

To interface our spherical representation with equirectangular panoramas, we use the forward and inverse angular transforms provided by HEALPix. The function $(\theta_p,\phi_p)=\operatorname{pix2ang}(N_{\mathrm{side}},p)$ converts a HEALPix pixel index $p$ into its spherical coordinates: $\theta_p\in[0,\pi]$ (colatitude) and $\phi_p\in[-\pi,\pi)$ (longitude, after wrapping the library output to this interval). Conversely, $p=\operatorname{ang2pix}(N_{\mathrm{side}},\theta,\phi)$ returns the HEALPix pixel containing the angular position $(\theta,\phi)$.

Using these angular coordinates, we construct a bidirectional mapping between HEALPix pixels and a panorama of resolution $H\times W$. For each HEALPix pixel $p$, we compute its equirectangular image coordinates as

$$
x=\left\lfloor\frac{\phi_p+\pi}{2\pi}(W-1)\right\rceil,\qquad
y=\left\lfloor\frac{\theta_p}{\pi}(H-1)\right\rceil.
\tag{S1}
$$

Similarly, for each panorama pixel $(y,x)$ with angular position $\theta=y\pi/(H-1)$, $\phi=2\pi x/(W-1)-\pi$, we recover its corresponding HEALPix index via $p=\operatorname{ang2pix}(N_{\mathrm{side}},\theta,\phi)$.

#### S1.2. HEALPix U-Net Architecture

For a given HEALPix resolution parameter $N_{\mathrm{side}}\in\{8,16,32\}$, the number of pixels is $N_{\mathrm{pix}}=12N_{\mathrm{side}}^2$, corresponding to $N_{\mathrm{pix}}\in\{768,3072,12288\}$, respectively. Each feature map therefore has shape $\mathbf{x}\in\mathbb{R}^{C\times N_{\mathrm{pix}}}$. Our U-Net comprises `SphericalConvBlock` (SCB), `SphericalConv` (SC), `SphericalDown` (SD), and `SphericalUp` (SU) modules.

ConvNeXt-base produces a feature map of shape $(1024,7,7)$. Pooling, flattening, and reshaping for each resolution form the initial spherical feature map with three channels: for $N_{\mathrm{side}}=8$, channel grouping and averaging followed by max pooling gives $(1024,7,7)\to(256,7,7)\to(256,3,3)\to(3,768)$; for $N_{\mathrm{side}}=16$, max pooling gives $(1024,7,7)\to(1024,3,3)\to(3,3072)$; and for $N_{\mathrm{side}}=32$, max pooling gives $(1024,7,7)\to(1024,6,6)\to(3,12288)$.

The encoder consists of a sequence of SCB×2+SD operations that increase the channel dimension while reducing $N_{\mathrm{pix}}$ by a factor of four at every stage. The decoder mirrors this structure via SU+SCB×2, where skip connections concatenate the encoder features with the up-sampled decoder features. A final spherical convolution maps the output back to three channels. The resulting pixel and channel transitions for all three resolutions ($N_{\mathrm{side}}=8,16,32$) are summarized in Table S1.

**Table S1.** Network structure of the spherical U-Net with HEALPix for $N_{\mathrm{side}}=8,16,32$. SCB denotes `SphericalConvBlock`, sDown denotes `SphericalDown`, sUp denotes `SphericalUp`, and sConv denotes `SphericalConv`. Each decoder row groups one up-sampling stage as sUp+SCB×2.

| Resolution | Operation | Channels | Pixels |
| --- | --- | --- | --- |
| $N_{\mathrm{side}}=8$ | ConvNeXt-base | $3\to1024$ | $224\times224\to7\times7$ |
| 8 | Channel grouping + mean | $1024\to256$ | $7\times7\to7\times7$ |
| 8 | MaxPool | $256\to256$ | $7\times7\to3\times3$ |
| 8 | Flatten + reshape | $256\to3$ | $3\times3\to768$ |
| 8 | SCB×2 + sDown | $3\to32$ | $768\to192$ |
| 8 | SCB×2 + sDown | $32\to64$ | $192\to48$ |
| 8 | SCB×2 + sDown | $64\to128$ | $48\to12$ |
| 8 | SCB×2 | $128\to256$ | $12\to12$ |
| 8 | sUp + SCB×2 | $384\to128$ | $12\to48$ |
| 8 | sUp + SCB×2 | $192\to64$ | $48\to192$ |
| 8 | sUp + SCB×2 | $96\to32$ | $192\to768$ |
| 8 | sConv | $32\to3$ | $768\to768$ |
| $N_{\mathrm{side}}=16$ | ConvNeXt-base | $3\to1024$ | $224\times224\to7\times7$ |
| 16 | MaxPool | $1024\to1024$ | $7\times7\to3\times3$ |
| 16 | Flatten + reshape | $1024\to3$ | $3\times3\to3072$ |
| 16 | SCB×2 + sDown | $3\to64$ | $3072\to768$ |
| 16 | SCB×2 + sDown | $64\to128$ | $768\to192$ |
| 16 | SCB×2 + sDown | $128\to256$ | $192\to48$ |
| 16 | SCB×2 + sDown | $256\to512$ | $48\to12$ |
| 16 | SCB×2 | $512\to1024$ | $12\to12$ |
| 16 | sUp + SCB×2 | $1536\to512$ | $12\to48$ |
| 16 | sUp + SCB×2 | $768\to256$ | $48\to192$ |
| 16 | sUp + SCB×2 | $384\to128$ | $192\to768$ |
| 16 | sUp + SCB×2 | $192\to64$ | $768\to3072$ |
| 16 | sConv | $64\to3$ | $3072\to3072$ |
| $N_{\mathrm{side}}=32$ | ConvNeXt-base | $3\to1024$ | $224\times224\to7\times7$ |
| 32 | MaxPool | $1024\to1024$ | $7\times7\to6\times6$ |
| 32 | Flatten + reshape | $1024\to3$ | $6\times6\to12288$ |
| 32 | SCB×2 + sDown | $3\to64$ | $12288\to3072$ |
| 32 | SCB×2 + sDown | $64\to128$ | $3072\to768$ |
| 32 | SCB×2 + sDown | $128\to256$ | $768\to192$ |
| 32 | SCB×2 + sDown | $256\to512$ | $192\to48$ |
| 32 | SCB×2 | $512\to1024$ | $48\to48$ |
| 32 | sUp + SCB×2 | $1536\to512$ | $48\to192$ |
| 32 | sUp + SCB×2 | $768\to256$ | $192\to768$ |
| 32 | sUp + SCB×2 | $384\to128$ | $768\to3072$ |
| 32 | sUp + SCB×2 | $192\to64$ | $3072\to12288$ |
| 32 | sConv | $64\to3$ | $12288\to12288$ |

A `SphericalConvBlock` applies a spherical convolution `SphericalConv` followed by batch normalization and a ReLU activation. In the encoder and decoder stages, we use two such blocks consecutively (SCB×2) at the same resolution and channel width. Specifically, we use the HEALPix CNN from [S2]:

**1) SphericalConv:** For each pixel index $i\in\{0,\ldots,N_{\mathrm{pix}}-1\}$, we gather a $3\times3$ spherical neighborhood $\mathcal{N}(i)$, which consists of the pixel itself and up to eight immediate neighbors defined by the HEALPix adjacency structure. The neighbors returned by the RING-indexed HEALPix implementation are stacked in the fixed order southwest, west, northwest, north, center, northeast, east, southeast, and south. If a neighbor is unavailable, the center pixel is repeated at that position. Given an input $\mathbf{x}\in\mathbb{R}^{C_{\mathrm{in}}\times N_{\mathrm{pix}}}$, we form a neighborhood-stacked representation $\mathbf{x}_{\mathcal{N}}\in\mathbb{R}^{C_{\mathrm{in}}\times9N_{\mathrm{pix}}}$ by concatenating $\mathbf{x}_{\mathcal{N}(i)}$ for all $i$. A one-dimensional convolution with kernel size $k=9$ and stride $s=9$ is then applied to $\mathbf{x}_{\mathcal{N}}$, producing

$$
\mathbf{y}=\operatorname{Conv1D}_{k,s}(\mathbf{x}_{\mathcal{N}})\in\mathbb{R}^{C_{\mathrm{out}}\times N_{\mathrm{pix}}}.
\tag{S2}
$$

This operation performs local aggregation over the HEALPix neighborhood.

**2) SphericalDown and SphericalUp:** HEALPix defines a hierarchical discretization of the sphere, in which each pixel at resolution $N_{\mathrm{side}}$ is associated with four child pixels at resolution $2N_{\mathrm{side}}$ [S1]. For a coarse RING index $j$, we first convert it to its NESTED index, obtain its four NESTED children, and convert those child indices back to RING:

$$
c_{j,k}=\operatorname{nested2ring}\bigl(2N_{\mathrm{side}},4\operatorname{ring2nested}(N_{\mathrm{side}},j)+k\bigr),\quad k=0,\ldots,3.
\tag{S3}
$$

Down-sampling averages the four fine-resolution children:

$$
\mathbf{y}_{\mathrm{down}}[:,:,j]=\frac{1}{4}\sum_{k=0}^{3}\mathbf{x}[:,:,c_{j,k}],
\tag{S4}
$$

and up-sampling scatters each coarse feature to the same four RING-indexed children:

$$
\mathbf{y}_{\mathrm{up}}[:,:,c_{j,k}]=\mathbf{x}[:,:,j],\quad k=0,\ldots,3.
\tag{S5}
$$

These operators change $N_{\mathrm{pix}}$ by a factor of four while preserving the HEALPix hierarchy.

#### S1.3. Dual-stream ControlNet Architecture

To better exploit both the partially-observed panorama and HEALPix lighting priors, we redesign ControlNet [S3] into a dual-stream architecture that processes the two forms of hints in parallel. The partially-observed panorama contains three projected RGB channels and one observation-mask channel. The model is modified by adding an HEALPix lighting hint encoder, an additional zero-conv projection path, and corresponding dual control feature streams that are jointly injected into the ControlledUNet decoder. The layer-by-layer architecture of our modified dual-stream ControlNet is summarized in Table S2.

**Table S2.** Architecture of our dual-stream ControlNet with HEALPix guidance. $H_p$ denotes the HEALPix condition branch, and $P_o$ denotes the partially-observed-panorama branch.

| Layer | I/O Shape |
| --- | --- |
| **Dual-Stream ControlNet** | |
| $H_p$ Hint Block | $(3,H,W)\to(64,H,W)$ |
| $P_o$ Hint Block | $(4,H,W)\to(64,H,W)$ |
| Encoder Block 1 | $(64,H,W)\to(128,H/2,W/2)$ |
| Encoder Block 2 | $(128,H/2,W/2)\to(256,H/4,W/4)$ |
| Encoder Block 3 | $(256,H/4,W/4)\to(512,H/8,W/8)$ |
| Encoder Block 4 | $(512,H/8,W/8)\to(512,H/16,W/16)$ |
| Middle Block | $(512,H/16,W/16)\to(512,H/16,W/16)$ |
| $H_p$ Zero Conv Blocks | $(512,H_i,W_i)\to(C_i,H_i,W_i)$ |
| $P_o$ Zero Conv Blocks | $(512,H_i,W_i)\to(C_i,H_i,W_i)$ |
| Output (dual) | $\{c_i^{H_p}\},\{c_i^{P_o}\}$ |
| **ControlledUNet** | |
| Encoder Blocks | $(x,t,\mathrm{context})\to(h,hs)$ |
| Mid Fusion | $(h,c_{\mathrm{mid}}^{H_p},c_{\mathrm{mid}}^{P_o})\to h'$ |
| Decoder Block 1 | $(h',hs_1,c_1^{H_p},c_1^{P_o})\to h_1$ |
| Decoder Block 2 | $(h_1,hs_2,c_2^{H_p},c_2^{P_o})\to h_2$ |
| Decoder Block 3 | $(h_2,hs_3,c_3^{H_p},c_3^{P_o})\to h_3$ |
| Decoder Block 4 | $(h_3,hs_4,c_4^{H_p},c_4^{P_o})\to h_4$ |
| Output | $(h_4)\to(\hat\epsilon)$ |

#### S1.4. Mapping Function

In the HDR compression path described in Algorithm S5, raw HDR values are first converted to the Perceptual Quantizer (PQ) domain [S4] using PQ encoding in Algorithm S1, then normalized and mapped to a uniform distribution through the luminance CDF, and finally transformed into a Gaussian latent representation using the Probit operator in Algorithm S4.

The HDR decompression path in Algorithm S6 applies the Gaussian CDF approximation in Algorithm S3 [S5], performs inverse CDF lookup to recover normalized PQ values, and reconstructs HDR values through PQ decoding in Algorithm S2. The Probit implementation uses a piecewise rational approximation [S6]. All numerical constants used are listed in Table S3, ensuring full consistency with the implementation.

##### Algorithm S1. PQ Encode($F_D$)

**Require:** $F_D\ge0$ (HDR value in the dataset scale), constants $m_1,m_2,c_1,c_2,c_3,L_{\mathrm{PQ}}$.

1. $F_D\leftarrow\max(F_D,0)$.
2. $Y\leftarrow F_D/L_{\mathrm{PQ}}$.
3. $Y^{m_1}\leftarrow Y^{m_1}$.
4. $E_p\leftarrow\left(\dfrac{c_1+c_2Y^{m_1}}{1+c_3Y^{m_1}}\right)^{m_2}$.
5. **Return** $E_p$.

##### Algorithm S2. PQ Decode($E_p$)

**Require:** $E_p\ge0$, constants $m_1,m_2,c_1,c_2,c_3,L_{\mathrm{PQ}},\epsilon,c_{2/3}$.

1. $E_p\leftarrow\max(E_p,0)$.
2. $x\leftarrow E_p^{1/m_2}$.
3. $x\leftarrow\min(x,c_{2/3}-\epsilon)$.
4. $\mathrm{num}\leftarrow\max(x-c_1,0)$.
5. $\mathrm{den}\leftarrow\max(c_2-c_3x,\epsilon)$.
6. $F_D\leftarrow L_{\mathrm{PQ}}\left(\dfrac{\mathrm{num}}{\mathrm{den}}\right)^{1/m_1}$.
7. **Return** $F_D$.

##### Algorithm S3. $\Phi(z)$ (Gaussian CDF approximation)

**Require:** $z$, constants $\alpha_1,\ldots,\alpha_5,p_\Phi$.

1. $s\leftarrow\operatorname{sign}(z)$.
2. $x\leftarrow\lvert z\rvert/\sqrt2$.
3. $t\leftarrow1/(1+p_\Phi x)$.
4. $\mathrm{erf}\leftarrow1-((((\alpha_5t+\alpha_4)t+\alpha_3)t+\alpha_2)t+\alpha_1)te^{-x^2}$.
5. $\mathrm{erf}\leftarrow s\cdot\mathrm{erf}$.
6. **Return** $0.5(1+\mathrm{erf})$.

##### Algorithm S4. Probit($u$) (inverse Gaussian CDF)

**Require:** $u\in(0,1)$ clipped by $\epsilon$, constants $A_i,B_i,C_i,D_i,p_{\mathrm{low}},p_{\mathrm{high}}$.

1. $u\leftarrow\min(\max(u,\epsilon),1-\epsilon)$.
2. **If** $u<p_{\mathrm{low}}$ **then**:
3. $q\leftarrow\sqrt{-2\ln u}$.
4. Use $(C_i,D_i)$ to compute $x$ (rational approximation).
5. **Else if** $u>p_{\mathrm{high}}$ **then**:
6. $q\leftarrow\sqrt{-2\ln(1-u)}$.
7. Use $(C_i,D_i)$ to compute $x$ (upper-tail approximation).
8. **Else**:
9. $q\leftarrow u-0.5$, $r\leftarrow q^2$.
10. Use $(A_i,B_i)$ to compute $x$ (central approximation).
11. **End if**.
12. **Return** $x$.

##### Algorithm S5. HDR Compression to Gaussian Domain

**Require:** HDR values $F_D$, LUT (`lut_x`, `lut_cdf`), $F_{\mathrm{max}}$.

1. $E_p\leftarrow\operatorname{PQ\_Encode}(F_D)$.
2. $Y_{\mathrm{max}}\leftarrow F_{\mathrm{max}}/L_{\mathrm{PQ}}$.
3. $E_{p,\mathrm{max}}\leftarrow\left(\dfrac{c_1+c_2Y_{\mathrm{max}}^{m_1}}{1+c_3Y_{\mathrm{max}}^{m_1}}\right)^{m_2}$.
4. $E_{p,\mathrm{max}}\leftarrow\max(E_{p,\mathrm{max}},\epsilon)$.
5. $e\leftarrow\operatorname{clip}(E_p/E_{p,\mathrm{max}},0,1)$.
6. $u\leftarrow\operatorname{interp}(e;\ \mathrm{lut\_x},\mathrm{lut\_cdf})$.
7. $Z\leftarrow\operatorname{Probit}(u)$.
8. **Return** $Z$.

##### Algorithm S6. HDR Decompression from Gaussian Domain

**Require:** Gaussian-domain values $Z$, LUT (`lut_x`, `lut_cdf`), $F_{\mathrm{max}}$.

1. $u\leftarrow\Phi(Z)$.
2. $u\leftarrow\operatorname{clip}(u,\epsilon,1-\epsilon)$.
3. $e\leftarrow\operatorname{interp}(u;\ \mathrm{lut\_cdf},\mathrm{lut\_x})$.
4. $Y_{\mathrm{max}}\leftarrow F_{\mathrm{max}}/L_{\mathrm{PQ}}$.
5. $E_{p,\mathrm{max}}\leftarrow\left(\dfrac{c_1+c_2Y_{\mathrm{max}}^{m_1}}{1+c_3Y_{\mathrm{max}}^{m_1}}\right)^{m_2}$.
6. $E_p\leftarrow\operatorname{clip}(e,0,1)\cdot\max(E_{p,\mathrm{max}},\epsilon)$.
7. $F_D\leftarrow\operatorname{PQ\_Decode}(E_p)$.
8. **Return** $F_D$.

**Table S3.** Constants used in HDR PQ, Gaussian CDF, and Probit mappings.

| Name | Value | Description |
| --- | --- | --- |
| $m_1$ | 0.1593017578125 | PQ constant |
| $m_2$ | 78.84375 | PQ constant |
| $c_1$ | 0.8359375 | PQ constant |
| $c_2$ | 18.8515625 | PQ constant |
| $c_3$ | 18.6875 | PQ constant |
| $L_{\mathrm{PQ}}$ | 10,000 | ST 2084 reference peak value for the mapping |
| $F_{\mathrm{max}}$ | 65,535 | HDR clipping bound used before CDF mapping |
| $\epsilon$ | $1\times10^{-6}$ | Numerical epsilon |
| $c_{2/3}$ | $c_2/c_3$ | Precomputed clamp ratio |
| $\alpha_1$ | 0.254829592 | $\Phi$ erf-approximation coefficient |
| $\alpha_2$ | -0.284496736 | $\Phi$ erf-approximation coefficient |
| $\alpha_3$ | 1.421413741 | $\Phi$ erf-approximation coefficient |
| $\alpha_4$ | -1.453152027 | $\Phi$ erf-approximation coefficient |
| $\alpha_5$ | 1.061405429 | $\Phi$ erf-approximation coefficient |
| $p_\Phi$ | 0.3275911 | $\Phi$ erf-approximation coefficient |
| $A_0$ | -39.69683028665376 | Probit coefficient (central) |
| $A_1$ | 220.9460984245205 | Probit coefficient (central) |
| $A_2$ | -275.9285104469687 | Probit coefficient (central) |
| $A_3$ | 138.3577518672690 | Probit coefficient (central) |
| $A_4$ | -30.66479806614716 | Probit coefficient (central) |
| $A_5$ | 2.506628277459239 | Probit coefficient (central) |
| $B_0$ | -54.47609879822406 | Probit coefficient (central) |
| $B_1$ | 161.5858368580409 | Probit coefficient (central) |
| $B_2$ | -155.6989798598866 | Probit coefficient (central) |
| $B_3$ | 66.80131188771972 | Probit coefficient (central) |
| $B_4$ | -13.28068155288572 | Probit coefficient (central) |
| $C_0$ | -7.784894002430293e-3 | Probit coefficient (tails) |
| $C_1$ | -0.3223964580411365 | Probit coefficient (tails) |
| $C_2$ | -2.400758277161838 | Probit coefficient (tails) |
| $C_3$ | -2.549732539343734 | Probit coefficient (tails) |
| $C_4$ | 4.374664141464968 | Probit coefficient (tails) |
| $C_5$ | 2.938163982698783 | Probit coefficient (tails) |
| $D_0$ | 7.784695709041462e-3 | Probit coefficient (tails) |
| $D_1$ | 0.3224671290700398 | Probit coefficient (tails) |
| $D_2$ | 2.445134137142996 | Probit coefficient (tails) |
| $D_3$ | 3.754408661907416 | Probit coefficient (tails) |
| $p_{\mathrm{low}}$ | 0.02425 | Probit lower split |
| $p_{\mathrm{high}}$ | 0.97575 | Probit upper split |

$L_{\mathrm{PQ}}$ is the ST 2084 reference peak value used by the mapping, whereas $F_{\mathrm{max}}$ is the clipping bound used by our compression pipeline. The HDR data are represented on a relative intensity scale, so these numerical parameters do not imply absolute photometric calibration.

### S2. More Ablation Studies

#### S2.1. Representation Fitting

All representations are fitted to the same $256\times128$ non-negative HDR panoramas. SH uses degrees $\ell=0,\ldots,54$. SG uses 3,072 lobes with fixed Fibonacci directions and a fixed sharpness of 1,536, and estimates only their RGB amplitudes. The equirectangular and HEALPix baselines use an $80\times40$ grid and $N_{\mathrm{side}}=16$, respectively. We use direct projection or resampling rather than iterative optimization.

#### S2.2. Stochastic Sampling Stability

We generate five outputs per input using different random seeds and apply the same median-dynamic-range selection rule. We compute scale-invariant RMSE (si-RMSE) as

$$
\operatorname{si\text{-}RMSE}=\sqrt{\operatorname{mean}\bigl((a\hat L-L)^2\bigr)},\qquad a=\frac{\langle\hat L,L\rangle}{\langle\hat L,\hat L\rangle}.
\tag{S6}
$$

Table S4 reports results over the complete indoor and outdoor test sets, comprising 3,280 images in total.

**Table S4.** Stochastic sampling stability over five random seeds. $\Delta$ denotes the difference between the median dynamic range result and the five-seed mean.

| Metric | Mean ± Std | Median-DR | $\Delta$ |
| --- | --- | --- | --- |
| RMSE ↓ | 5.739 ± 0.887 | 6.356 | +0.616 |
| si-RMSE ↓ | 3.865 ± 0.034 | 3.863 | −0.001 |
| RGB ang. ↓ | 6.523 ± 0.333 | 6.278 | −0.246 |
| AE ↓ | 31.400 ± 2.464 | 29.285 | −2.115 |

Fig. S2 further shows texture diversity across seeds while the main illumination distribution remains consistent.

![Figure S2: Two input views and diverse generated panoramas from different random seeds.](/content/papers/TIP2026/pictures_supp/figure-02.webp "layout:half")

**Figure S2.** Stochastic sampling results generated with different random seeds.

#### S2.3. Robustness to Input Variations

We test $50^\circ/70^\circ$ settings for the field of view (FOV), portrait/landscape aspect ratios, nonzero yaw and pitch, and roll angles of $\pm30^\circ$. As shown in Fig. S3, the model is reasonably robust to moderate changes in FOV, aspect ratio, yaw, and pitch, while large roll angles remain challenging because the training inputs are upright views without roll augmentation.

![Figure S3: Nine combinations of field of view, roll, aspect ratio, yaw and pitch with their predicted illumination.](/content/papers/TIP2026/pictures_supp/figure-03.webp "layout:half")

**Figure S3.** Robustness to input FOV, aspect ratio, yaw, pitch, and roll variations.

#### S2.4. Observed-Region Preservation

We crop the observed region corresponding to the limited-FOV input image from each generated panorama and evaluate PSNR, SSIM [S7], and boundary-RMSE. The boundary-RMSE is calculated in a band 16 pixels wide along the four edges of the $224\times224$ observed crop. Table S5 and Fig. S4 show that our method better preserves the observed region and boundary than IllumiDiff [S8] and StyleLight [S9]. EverLight [S10] achieves the best indoor scores because it composites the original input with the generated result as a final step, whereas our method directly outputs the complete panorama. Slight changes therefore remain in our observed region due to VAE encoding and decoding.

**Table S5.** Observed-region preservation.

| Scene | Methods | PSNR ↑ | SSIM ↑ | boundary-RMSE ↓ |
| --- | --- | --- | --- | --- |
| Outdoor | IllumiDiff | 12.38 | 0.4332 | 0.2644 |
| Outdoor | StyleLight | 11.21 | 0.3892 | 0.3624 |
| Outdoor | Ours | **12.99** | **0.4824** | **0.2541** |
| Indoor | IllumiDiff | 22.73 | 0.7410 | 0.0882 |
| Indoor | StyleLight | 15.34 | 0.5569 | 0.2144 |
| Indoor | EverLight | **28.89** | **0.8427** | **0.0405** |
| Indoor | Ours | 25.60 | 0.7697 | 0.0576 |

![Figure S4: Outdoor and indoor observed-region crops compared with StyleLight, IllumiDiff and EverLight.](/content/papers/TIP2026/pictures_supp/figure-04.webp "layout:half")

**Figure S4.** Qualitative comparison of observed-region and boundary preservation.

#### S2.5. Laplacian Weight Ablation

We analyze the balance between compact light-source preservation and local noise suppression by training the HEALPix illumination estimator with Laplacian weights $\lambda\in\{0,0.1,1.0\}$. With $\lambda=0$, the prediction preserves more high-frequency variation but also introduces local noise. With $\lambda=1.0$, the illumination becomes the smoothest but compact bright emitters are visibly attenuated. The selected value $\lambda=0.1$ provides a better balance between preserving small light sources and maintaining a coherent spherical distribution.

**Table S6.** Quantitative ablation of the Laplacian weight.

| Scene | Weights | si-RMSE ↓ | RMSLE ↓ | RGB ang. ↓ | AE ↓ |
| --- | --- | --- | --- | --- | --- |
| Indoor | 0 | 4.390 | 0.437 | 14.38 | 57.34 |
| Indoor | 0.1 | 4.381 | 0.439 | 14.31 | 57.83 |
| Indoor | 1.0 | 4.391 | 0.469 | 14.77 | 58.88 |
| Outdoor | 0 | 0.628 | 0.346 | 13.96 | 55.54 |
| Outdoor | 0.1 | 0.620 | 0.333 | 13.94 | 55.74 |
| Outdoor | 1.0 | 0.621 | 0.341 | 14.82 | 56.90 |

![Figure S5: Illumination estimates at Laplacian weights 0, 0.1 and 1.0 compared with ground truth.](/content/papers/TIP2026/pictures_supp/figure-05.webp "layout:half")

**Figure S5.** Qualitative ablation of the Laplacian weight.

### S3. More Results

We provide additional results, including predicted environment maps and renderings for indoor (Fig. S6) and outdoor (Fig. S7) scenes in the test set, and compare them with the ground truth. We also evaluate on in-the-wild images (Fig. S8) collected from the Internet, using DiffusionLight [S11] outputs as a reference.

![Figure S6: Thirteen indoor test scenes with inputs, HEALPix estimates, predicted HDR panoramas, rendered spheres and ground truth.](/content/papers/TIP2026/pictures_supp/figure-06.webp)

**Figure S6.** Additional results on indoor test scenes.

![Figure S7: Thirteen outdoor test scenes with inputs, HEALPix estimates, predicted HDR panoramas, rendered spheres and ground truth.](/content/papers/TIP2026/pictures_supp/figure-07.webp)

**Figure S7.** Additional results on outdoor test scenes.

![Figure S8: Thirteen in-the-wild Internet images with HEALPix estimates, HDR panorama predictions and DiffusionLight comparisons.](/content/papers/TIP2026/pictures_supp/figure-08.webp)

**Figure S8.** Additional comparisons with DiffusionLight [S11] on in-the-wild Internet images.

### Supplementary References

[S1] K. M. Gorski; E. Hivon; A. J. Banday; B. D. Wandelt; F. K. Hansen; M. Reinecke; M. Bartelmann. **HEALPix: A framework for high-resolution discretization and fast analysis of data distributed on the sphere.** *The Astrophysical Journal*, 622(2), 759, 2005.

[S2] N. Krachmalnicoff; M. Tomasi. **Convolutional neural networks on the HEALPix sphere: a pixel-based algorithm and its application to CMB data analysis.** *Astronomy & Astrophysics*, 628, A129, 2019.

[S3] L. Zhang; A. Rao; M. Agrawala. **Adding conditional control to text-to-image diffusion models.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 3836–3847, 2023.

[S4] Society of Motion Picture and Television Engineers. **High dynamic range electro-optical transfer function of mastering reference displays.** *SMPTE ST 2084:2014*, 2014.

[S5] M. Abramowitz; I. A. Stegun. **Handbook of Mathematical Functions with Formulas, Graphs, and Mathematical Tables.** National Bureau of Standards, 1964.

[S6] P. J. Acklam. **An algorithm for computing the inverse normal cumulative distribution function.** 2003. [Archived algorithm](https://web.archive.org/web/20150910063920/http://home.online.no/~pjacklam/notes/invnorm/).

[S7] Z. Wang; A. C. Bovik; H. R. Sheikh; E. P. Simoncelli. **Image quality assessment: From error visibility to structural similarity.** *IEEE Transactions on Image Processing*, 13(4), 600–612, 2004.

[S8] S. Shen; Z. Bao; W. Xu; C. Xiao. **IllumiDiff: Indoor illumination estimation from a single image with diffusion model.** *IEEE Transactions on Visualization and Computer Graphics*, 31(10), 7752–7768, 2025.

[S9] G. Wang; Y. Yang; C. C. Loy; Z. Liu. **StyleLight: HDR panorama generation for lighting estimation and editing.** *European Conference on Computer Vision*, Springer, 477–492, 2022.

[S10] M. R. K. Dastjerdi; J. Eisenmann; Y. Hold-Geoffroy; J.-F. Lalonde. **EverLight: Indoor-outdoor editable HDR lighting estimation.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 7420–7429, 2023.

[S11] P. Phongthawee; W. Chinchuthakun; N. Sinsunthithet; V. Jampani; A. Raj; P. Khungurn; S. Suwajanakorn. **DiffusionLight: Light probes for free by painting a chrome ball.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 98–108, 2024.
