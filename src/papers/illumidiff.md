## Abstract

Illumination estimation from a single indoor image is a promising yet challenging task. Existing indoor illumination estimation methods mainly regress lighting parameters or infer a panorama from a limited field-of-view image.
Nevertheless, these methods fail to recover a panorama with both well-distributed illumination and detailed environment textures, leading to a lack of realism in rendering the embedded 3D objects with complex materials.
This paper presents a novel multi-stage illumination estimation framework named IllumiDiff.
Specifically, in Stage I, we first estimate illumination conditions from the input image, including the illumination distribution as well as the environmental texture of the scene.
In Stage II, guided by the estimated illumination conditions, we design a conditional panoramic texture diffusion model to generate a high-quality LDR panorama.
In Stage III, we leverage the illumination conditions to further reconstruct the LDR panorama to an HDR panorama.
Extensive experiments demonstrate that our IllumiDiff can generate an HDR panorama with realistic illumination distribution and rich texture details from a single limited field-of-view indoor image.
The generated panorama can produce impressive rendering results for the embedded 3D objects with various materials.

**Keywords.** Illumination estimation, spherical Gaussian, diffusion model, high dynamic range image.

## 1. Introduction

Estimating scene illumination from a single limited field-of-view low dynamic range (LDR) image is a crucial problem in computer graphics and computer vision, with important applications in tasks such as augmented reality and photorealistic rendering.
For example, in the realistic 3D object compositing task, illumination estimation often requires inferring accurate high dynamic range (HDR) illumination from an LDR image.
Unsatisfactory illumination will reduce the realism of the embedded 3D object, thus affecting the quality of the corresponding visual tasks.

However, recovering panoramic illumination information outside the camera’s perspective remains challenging.
The information provided by a single image is limited, lacking major scene content and essential attributes such as geometry and material properties.
Furthermore, unlike outdoor scenes dominated by sunlight that can be simplified into a straightforward sky model [1, 2], indoor illumination consists of various artificial and natural lighting, resulting in a more complex distribution of light source positions and intensities, along with the need to account for indirect lighting.

![Figure 1: Rendering results of our proposed method](/content/papers/TVCG2025/figures/teaser.webp "layout:half")

**Figure 1.** Rendering results of our proposed method. Given a single image with a limited field of view as input, our approach produces a high-quality HDR panorama with realistic lighting and rich texture details, which are well-suited for rendering embedded 3D objects with reflective materials. Note that all HDR images in this paper have been tone-mapped to LDR images for better visualization.

Current deep learning-based illumination estimation methods typically predict illumination parameters through regression or utilize generative models to obtain HDR panoramas.
Although these methods produce impressive results, they also have limitations.
The methods that only predict illumination parameters [3, 4] often lack environmental textures, making them unsuitable for rendering objects with highly reflective surfaces.
The methods that generate panoramas using models like GANs [5, 6, 7] can result in unrealistic tones and illumination due to insufficient modeling of illumination information.
The methods that generate panorama guided with illumination parameters [8, 9] face challenges such as limited HDR panorama datasets, leading to detail blurring and structural inconsistencies in the generated results.

Considering the above drawbacks, we propose a novel illumination estimation framework named IllumiDiff.
Our method aims to generate a high-quality HDR panorama with realistic illumination distribution as well as rich texture details from a single limited field-of-view image.
Specifically, IllumiDiff consists of three stages.
In Stage I, referred to as the illumination distribution estimation stage, we estimate the illumination distribution from a single LDR image. We predict the illumination parameters, which are then projected into an HDR illumination panorama and an LDR texture panorama, serving as the illumination conditions for subsequent stages.
In Stage II, referred to as the panorama generation stage, we utilize the predicted illumination conditions to guide the diffusion model [10] in restoring texture details, thereby generating a high-quality LDR panorama.
Finally, in Stage III, referred to as the HDR reconstruction stage, we use the predicted HDR illumination as guidance to enhance the generated LDR panorama into an HDR panorama, enabling realistic 3D objects embedded.
The results of our method are shown in Fig. 1, and the pipeline is illuminated in Fig. 2.

![Figure 2: Overview of IllumiDiff](/content/papers/TVCG2025/figures/network/overview.webp)

**Figure 2.** Overview of IllumiDiff. Our method divides the illumination estimation task into three stages. At Stage I, we predict SG and ASG parameters from the input image and project them into an HDR illumination panorama and an LDR texture panorama, respectively. At Stage II, we propose a panoramic texture generation diffusion model to generate an LDR panorama with conditions from Stage I. At Stage III, we further enhance the LDR panorama to an HDR panorama.

To extract high-quality panoramic illumination distribution information from the limited field-of-view scene, we decouple scene illumination into two components: prominent light sources and environment textures.
Specifically, we exploit spherical Gaussians (SGs) [11] to parameterize prominent light sources, and anisotropic spherical Gaussians (ASGs) [12] for rough environment textures.
These parameters effectively capture the distribution of illumination in a scene, can be easily learned by deep neural networks, and can be projected into a panoramic form, guiding the HDR panorama generation in subsequent stages.

Additionally, to generate high-quality panoramas, we propose a panoramic texture generation diffusion model based on latent diffusion models. Unlike GAN-based methods [7, 9], which are limited by datasets and tend to generate blurry texture details, our model leverages the powerful generative capabilities of pre-trained diffusion models [13] to produce high-quality LDR panoramas with rich texture details. Our generated panoramas maintain a clear structure with minimal artifacts and exhibit highly realistic reflections when rendering glossy or specular objects.
Our model uses predicted illumination conditions, including HDR illumination and LDR textures, to guide the generation process, ensuring that the generated panorama retains consistent tone and realistic illumination distribution with respect to the input image.

Since diffusion models designed for Gaussian-distributed data often struggle with the complex distributions of HDR images, leading to loss of detail in bright and dark areas, we generate LDR panoramas using the diffusion model and then introduce an HDR reconstruction network to expand the dynamic range.
The network utilizes HDR illumination to effectively constrain the position and intensity of light sources, enhancing them to reduce errors that cause abnormal brightness and maintain tone consistency.

Our IllumiDiff can generate a high-quality HDR panorama with a single image as input, which can be used to render embedded 3D objects with various materials to achieve photo-realistic results.
Experiments on public datasets show that our method outperforms existing algorithms on both standard quantitative metrics and our introduced shadow displacement error metric.
Our main contributions are summarized as follows:

- Propose a three-stage illumination estimation method, IllumiDiff, which is capable of generating a detailed HDR panorama from a single LDR image for realistic 3D object rendering.
- Design a parameterization method for illumination distribution estimation, which introduces anisotropic spherical Gaussians to achieve more accurate and comprehensive results.
- Develop a diffusion model-based panorama generation network and an HDR reconstruction network, both guided by illumination conditions, to produce a high-quality HDR panorama.

## 2. Related Work

Illumination estimation is a classic problem in computer graphics and computer vision and can serve as a subtask for inverse rendering[14, 15]. It has wide applications in tasks such as 3D reconstruction [16, 17], image compositing [18, 19, 20, 21] and image decomposition [22, 23].
Some methods enhance prediction accuracy by using additional inputs, such as text[24, 25], stereo images[26], multi-view images[27], depth maps[28, 29] or video sequences[30].
Traditional approaches [31, 32, 33, 34] are limited by the requirement for additional user input or assumptions on lighting, geometry, etc.

With the advancement of deep learning, data-driven methods have become mainstream in illumination estimation.
Existing deep learning-based methods can be broadly categorized into three types: parameterizing illumination and regressing parameters, directly generating HDR panoramas, and hybrid approaches using parameters to guide the generation of HDR panoramas.
In this paper, we will focus our discussion on the indoor scene illumination estimation with a single limited field-of-view LDR image as input.

**Parametric Illumination Prediction.**
Some methods simplify the representation of lighting through parameterization, and then design a network to predict the parameters.
The lighting parameters are primarily represented using spherical basis functions [35], including spherical Gaussians[36, 3, 4, 11, 37], spherical harmonics[38, 39, 40, 29], and spherical wavelets[41, 42]. Visually, the results of these methods appear similar, but their ability to fit illumination at different frequencies varies significantly.
Among them, Garon *et al.* [38] estimate spatial-varying indoor lighting represented by 5th-order spherical harmonic coefficients.
Gardner *et al.* [3] discriminate the region of lighting sources and ambient light by a threshold, and then they extract the lighting parameters for network training.
Bai *et al.* [4] use spherical Gaussians with fixed directions and bandwidth and only estimate various weights to approximate low dimensional lighting information.
However, the limited parameters are insufficient to present the texture details of the indoor scene.

**Direct Panorama Generation.** Another widely used method is to directly generate an HDR panorama through a generative model network.
Some methods [43, 44, 45, 46, 7, 47, 48] generate HDR output directly from input images using an end-to-end model.
Among them, Gardner *et al.* [43] train a CNN with an LDR dataset [49] to predict the location of lighting sources, and build an HDR dataset to estimate the intensities of the lighting sources.
Wang *et al.* [7] propose a dual-StyleGAN panorama synthesis network for indoor illumination estimation.
Phongthawee *et al.* [48] leverage a large-scale text-to-image model, and employ a text-guided network to generate multi-exposure chrome balls at the center of the input image.
However, it is difficult to optimize both lighting source and illumination distribution estimation, resulting in a lack of realism in the rendered results.

Other approaches first predict an LDR panorama from the input image and obtain an HDR panorama through inverse tone mapping. Leveraging the powerful generative capabilities of diffusion models, some methods [50, 51] can reconstruct high-quality LDR panoramas from perspective images. However, these methods often require text as additional input, and the generated content and tone are challenging to align with the input images solely through text control. In the HDR reconstruction process, Song *et al.* [6] and Park *et al.* [52] developed and trained their own LDR-to-HDR models, whereas Lighthouse [26] and Bai *et al.* [53] utilized existing techniques.
Most existing HDR reconstruction methods [54, 55, 56] focus on perspective images, while some methods [57, 58, 59, 24] have been optimized for panoramas.

**Hybrid Approach.**
The prevalent approaches combine the aforementioned two methods [8, 60, 61, 62, 9] by initially estimating lighting parameters, which then guide the generative model to produce panoramas with texture details.
By leveraging the strengths of both techniques, this method effectively enhances the accuracy of the illumination distribution in the generated panoramas.
Among them, Zhan *et al.* [8] formulate the illumination estimation as the regression of the geometric illumination distribution and finally generate a panorama.
Weber *et al.* [61] estimates panoramic lighting by adding additional layout information.
Dastjerdi *et al.* [9] focus on generating HDR panoramas with rich details, utilizing a few spherical Gaussians to approximate the distribution of lighting.
Unlike previous methods that use GAN models with SGs guidance,
we introduce anisotropic spherical Gaussians to enhance conditions
and incorporate powerful pre-trained diffusion models to enrich the texture details in the generated panorama.

## 3. Method

In this section, we present our IllumiDiff framework, which is divided into three stages. An overview of the complete process is illustrated in Fig. 2.
Initially, in Stage I, we introduce the parameterization and estimation of illumination.
Subsequently, in Stage II, we present a novel diffusion model that utilizes the estimated illumination to generate high-quality LDR panoramas.
Finally, in Stage III, we propose the illumination-guided HDR reconstructed model.

### 3.1. Stage I: Illumination Distribution Estimation

**Lighting Presentation.**
Estimating illumination from a single indoor image is challenging due to the limited scene representation and lack of shadows or precise geometric and material information for guidance.
Therefore, we focus more on the visual plausibility of the estimated illumination rather than the accuracy.
The visual plausibility involves preserving consistent tone and brightness with the input image, while ensuring a coherent layout in the generated indoor scene texture.

We divide the scene's illumination into two components.
The first component is light sources, denoted as **HDR illumination**, including direct lighting and prominent indirect lighting, primarily affecting the brightness, tone, and shadows of the embedded object.
The second component consists of environmental textures, denoted as **LDR texture**, which influence realism when rendering highly reflective objects.
At this stage, we parameterize both components of illumination, then predict the position and intensity of direct lighting and also perform a rough texture estimation of the scene.
The predicted HDR illumination combined with the LDR texture forms the **illumination conditions**, guiding the neural network in the subsequent stages.
The overall process of Stage I is illustrated in Fig. 3.

![Figure 3: Overview of Stage I](/content/papers/TVCG2025/figures/network/stageI.webp "layout:aside")

**Figure 3.** Overview of Stage I. We employ two independent networks to predict the spherical Gaussian parameters and anisotropic spherical Gaussian parameters, respectively. These parameters are then projected into HDR illumination panoramas and LDR texture panoramas, which subsequently guide the generation of detailed panorama images.

**HDR Illumination Estimation.**
Previously, many methods represented light sources using **isotropic spherical Gaussians (SGs)**[11] and designed deep neural networks to predict the SG parameters.
Some methods [36, 8, 4] use 128 SG lobes fixed at specific positions on the sphere via the Fibonacci scheme, reducing complexity in prediction or training and limiting dynamic range.
In contrast, we select a few free SG lobes to represent light sources, aiming to predict a more plausible illumination distribution and achieve a higher dynamic range, thereby rendering more realistic shadows.
Specifically, we use K=12 SG [11] lobes to represent the distribution of light sources, with each SG lobe defined by:

$$
G(\mathbf{v}; \mathbf{p}, \lambda, w) = w e^{\lambda (\mathbf{v} \cdot \mathbf{p} - 1)},
\tag{1}
$$

where
$\mathbf{v} \in \mathbb{S}^2$ is a unit vector on the sphere,
$\mathbf{p} \in \mathbb{S}^2$ is the center direction of the lobe,
$\lambda \in \mathbb{R}$ is the sharpness parameter, controlling the concentration of the lobe around the center, and $w \in \mathbb{R}^3$ denotes the RGB color of the lobe.
By sampling a specified number of pixels in the spherical space, we can convert each SG lobe into a panorama with equirectangular projection, and by combining them all, we obtain the HDR illumination panorama.
For each pixel, its color value can be calculated as follows:

$$
L_{sg}(\mathbf{v}) = \sum^K_{k=1}G(\mathbf{v};p_k,\lambda_k,w_k),
\tag{2}
$$

where $K$ denotes the number of SGs.

We propose an effective network **SGNet** to predict the SGs parameters, including the position of each lobe.
Our SGNet is based on DenseNet 161 [63],
which takes a single LDR image with a limited viewpoint as input and outputs the parameters $p, \lambda, w$ of the SGs separately, as shown in Fig. 3.
We also proposed a simple illumination detection model (**IDNet**) based on a basic U-Net structure to detect visible light sources, which takes an LDR panorama or perspective image as input and outputs a corresponding illumination mask.
Subsequently, the illumination mask is concatenated with the intermediate vectors of the SGNet through two layers of convolution operations, guiding the network to focus on visible light sources.
We present HDR illumination estimation sample results from SGNet in Fig. 4.

![Figure 4: Results from Stage I](/content/papers/TVCG2025/figures/network/stageI_result.webp)

**Figure 4.** Results from Stage I. Given a single input image (a), we estimate the illumination mask (b), the HDR illumination panorama (c), and the LDR texture panorama (d). Compared to the ground truth (e), our method effectively predicts reasonable light source positions and texture distributions.

**LDR Texture Estimation.**
To achieve a coarse prediction of environment textures, an efficient and high-quality method for parametric representation is necessary.
Instead of using isotropic spherical Gaussian lobes, we represent the illumination distribution of panoramas as a weighted sum of K=128 **anisotropic spherical Gaussians (ASGs)**[12] lobes at fixed positions.
An ASG extends the spherical Gaussian by applying different scaling factors along different directions on the sphere, providing a more flexible and directional distribution.

To determine the position of an ASG, three mutually orthogonal coordinate vectors are required.
Since predicting such numerous vectors is difficult, we only retain the lobe vector and use a rotation angle parameter to control the direction of the lobe. Additionally, since the center position of the ASG is fixed, we only need to predict the rotation angle, x-axis bandwidth, y-axis bandwidth, and color intensity, resulting in a parameter count of $128 \times 6$.
Finally, each of our ASG lobes is defined by:

$$
\begin{aligned}
A(\mathbf{v};\alpha,\lambda,\mu,w)= w \cdot S(v;\mathbf{n})\cdot e^{{-\lambda(v \cdot R_{x}(\alpha;\mathbf{n}))^2}-\mu(v\cdot R_{y}(\alpha;\mathbf{n}))^2},
\end{aligned}
\tag{3}
$$

where
$v \in \mathbb{S}^2$ is a vector giving the direction on the sphere, which is usually divided into azimuth and elevation angles.
$\mathbf{n}$ represents the normal and $\alpha \in \mathbb{R}$ controls the rotation angle of each lobe around the normal axis.
$\lambda, \mu \in \mathbb{R}$ are the sharpness for tangent and bi-tangent axes, respectively, and they also represent the decay rate of the lobe.
$w \in \mathbb{R}^3$ for RGB channels is the amplitude or intensity of the lobe.
The smooth term $S(v;\mathbf{n})$ is represented as $max(v\cdot \mathbf{n},0)$ to avoid a lobe appearing twice on the sphere.
$R_x$ and $R_y$ represent the tangent and bi-tangent axes, respectively:

$$
\begin{aligned}
R_{x}(\alpha;\mathbf{n})=cos(\alpha)\mathbf{n}_{x} + sin(\alpha)(\mathbf{n}_{x} \times \mathbf{n}),
\\
R_{y}(\alpha;\mathbf{n})=R_{x}(\alpha;\mathbf{n})\times \mathbf{n},
\end{aligned}
\tag{4}
$$

in which $\mathbf{n}_{x} \in \mathbb{R}^3$ is the initial tangent vector, which follows the same direction as the texture coordinate system. When $\alpha = 0$ and $\lambda = \mu$, ASGs exhibit the same visual effects as SGs.
We project and accumulate the ASG lobes into the panorama to obtain the LDR texture panorama.
Similar to Eq. 2, each pixel of the LDR texture panorama can be represented accordingly:

$$
L_{asg}(v) = \sum^K_{k=1}A(v;\alpha_k,\lambda_k,\mu_k,w_k).
\tag{5}
$$

Similar to SGNet, we introduce **ASGNet**, which takes LDR perspective images as input to estimate ASG parameters.
The encoder of ASGNet is also based on DenseNet161[63], which outputs the parameters $\alpha, \lambda, \mu, w$ of the ASGs separately, as shown in Fig. 3.
We present sample results of LDR texture estimation in Fig. 4.

**Loss functions.**
We designed three independent neural networks, each with its own loss function during the training process.
For IDNet, we use the BCE loss function:

$$
\mathcal{L}_{BCE} = -\frac{1}{N} \sum_{i=1}^N \left[ y_i \log(\hat{y}_i) + (1 - y_i) \log(1 - \hat{y}_i) \right],
\tag{6}
$$

where $N$ is the number of pixels, $y_i$ is the true label of the $i$-th pixel, where $y_i \in \{0, 1\}$, $\hat{y}_i \in [0, 1]$ is the predicted probability of the $i$-th pixel being in the positive class.

For SGNet, we define the loss as a combination of panorama loss and SG space pair loss:

$$
\mathcal{L}_{SG} = w_{1}\mathcal{L}_{pano} + w_{2}\mathcal{L}_{SP},
\tag{7}
$$

where $w_1$ = 0.2, $w_2$ = 1.
Specifically, the panorama loss $\mathcal{L}_{pano}$ calculates the L2 distance between the projected HDR panorama in log space and the ground truth (GT), defined as follows:

$$
\mathcal{L}_{pano} = l_2(log(L_{est}+1), log(L+1)),
\tag{8}
$$

where $L$ is the HDR illumination segmentation, $L_{est}$ is the estimated HDR illumination panorama.

The SG parameter loss calculates the L2 distance between the parameters and the GT, with $w$ and $\lambda$ being calculated in the log domain.
Note that for all $K$ sets of SG parameters, since each includes a position parameter $p$, the order of parameters in the matrix does not affect the resulting projected panorama.
Therefore, we propose the **SG space pair (SP) loss**:

$$
\mathcal{L}_{SP} = \sum_{i=1}^{n} \left\| \theta_i - \rho(\theta_i) \right\|_2^2,
\quad \theta \in \{ p, log(\lambda), log(w) \},
\tag{9}
$$

where $n$ represents the number of SG lobes, $\theta$ represents the SG parameters in Eq. 1, and $\rho(\theta)$ denotes the pairing function.
$\rho(\theta)$ pairs each $\theta$ with the nearest GT value. Specifically, it constructs a set of predicted and GT pairs by matching each predicted SG parameter with its closest GT SG parameter.
The pair set is constructed using the Hungarian algorithm [64], ensuring no duplicate pairs and achieving the minimum overall pairing distance. Each predicted SG parameter is matched with the nearest one in the GT matrix based on spatial proximity.

For ASGNet, similar to SGNet, the loss comprises the panorama loss and ASG parameter loss:

$$
\mathcal{L}_{ASG} = w_{1}\mathcal{L}_{pano} + w_{2}\mathcal{L}_{param},
\tag{10}
$$

where $w_1$ = 1, $w_2$ = 1, and the panorama loss is denoted as follows:

$$
\mathcal{L}_{pano} = l_2(clip(L_{est}), L),
\tag{11}
$$

the $clip$ function indicates that the panorama will be clipped in (0,1).
Since our ASG lobes are fixed, the ASG parameters do not include positional information, the parameter loss can be expressed as follows:

$$
\mathcal{L}_{param} = \sum_{i=1}^{n} \left\| \hat{\theta}_i - \theta_i \right\|_2^2,
\quad {\theta} \in \{ \alpha, \lambda, \mu, w \},
\tag{12}
$$

where $n$ represents the number of ASG lobes, and $\theta_i$ denotes the GT values of the ASG parameters.

### 3.2. Stage II: Panoramic Texture Generation

A richly textured HDR panorama can provide more realistic lighting and environment mapping for rendering the embedded 3D models.
The HDR illumination and LDR texture generated in Stage I are usually blurred and simplified panoramas, as illustrated in Fig. 4. Therefore, it is necessary to recover the corresponding rich texture details.
Considering both the generation quality and training efficiency of diffusion models, we chose to use the Latent Diffusion Models [13] (LDMs) as the base model.

LDMs build on the core principles of Denoising Diffusion Probabilistic Models (DDPMs) but introduce enhancements by encoding images into a lower-dimensional latent space.
This encoding leverages image-specific inductive biases, allowing for more efficient and high-quality image generation.
The VQ-based [65] encoder $\mathcal{E}$ transforms an image $x$ into a latent representation $z = \mathcal{E}(x)$, effectively compressing the image into a smaller, structured latent space.
Then, the VQ-based decoder $\mathcal{D}$ upscales $z$ back to its original, higher resolution.
This approach enables efficient training and high-quality image reconstructions.

Given a limited field-of-view image, we use an equirectangular projection method to project it to the center of a blank panorama (assuming the camera has a horizontal perspective). At this point, about 87.5%of the panorama remains blank.
Thus, the task of Stage II task can be viewed as large-area inpainting.
Using LDMs, the completion process can be represented as follows:

$$
\begin{aligned}
z_{t-1}=m_d\odot z_{t-1}^{inner}+(1-m_d)\odot z_{t-1}^{outer},\\[0.5em]
z_{t-1}^{inner}\sim q(z_t|z_{t-1}), \quad
z_{t-1}^{outer}\sim p_\theta(z_{t-1}|z_t),
\end{aligned}
\tag{13}
$$

where $\odot$ represent element-wise multiplication, $z$ represents the encoded panorama in the latent space, $m_d$ denotes the encoded mask in the latent space, $z_{t-1}^{inner}$ indicates the input image portion of the panorama, and $z_{t-1}^{outer}$ represents the uncompleted portion of the panorama. q is the forward distribution in the diffusion process and $p_\theta$ is the inverse distribution.
After T iterations, $z_0$ is restored to image space using the pre-trained decoder.

Although the original LDMs can be applied to inpainting tasks, it struggles to handle such large missing areas, resulting in poor completion with mostly blurry textures, as shown in Fig. 6.
Moreover, it lacks an understanding of indoor scene layouts and the special projection methods of panoramas.
In the previous stage, we obtained the approximate illumination (SGs) and texture tone distribution (ASGs) of the scene from the input image. Using this information, we can train the LDM to generate panoramas based on the SG and ASG projections.

![Figure 6: The visual comparison results of Stage II with original LDMs 13 and inpainting models LaMa 66](/content/papers/TVCG2025/figures/network/stageII_result.webp)

**Figure 6.** The visual comparison results of Stage II with original LDMs [13] and inpainting models LaMa [66]. The input image has been projected into a panorama before completing the inpainting process.

Based on this observation, we propose an illumination-guided panoramic texture generation diffusion model, as shown in Fig. 5.
The conditions consist of three parts: a panorama mask projected from the input image as the **mask condition**, an HDR illumination panorama as the **HDR condition**, and an LDR texture panorama as the **LDR condition**.
The initial noise used to guide the denoising process can be expressed as follows:

![Figure 5: Overview of Stage II](/content/papers/TVCG2025/figures/network/stageII.webp)

**Figure 5.** Overview of Stage II. During this stage, the input image is projected onto the center of the panorama, followed by a diffusion noise addition process in the latent space, guided by multiple conditions.

$$
\begin{aligned}
z_T^d = \text{concat}(z_T; \mathcal{E}_{LDR}(\text{concat}(m,L_{asg}))),
\end{aligned}
\tag{14}
$$

where the $\text{concat}$ function represents vector concatenation,
$z_T$ is the noise obtained from the noise addition phase,
$cond$ is the latent presentation of all the conditions,
$m$ is the mask provided for the region to be completed,
and $L_{asg}$ is the LDR texture panorama from Stage I.
$\mathcal{E}_{LDR}$ is an VQ-based encoder [65] specialized for guiding image encoding.

LDMs maintain the spatial structure of images by using a time-conditional U-Net  $\epsilon_\theta(\circ, t)$ built primarily from 2D convolutional layers.
This architectural choice focuses on preserving perceptually relevant features during the generation process.
To enhance the guidance of HDR illumination in the panorama generation process, we introduce $z_h$ into the U-Net through a latent HDR guidance layer composed of several simple convolutional layers. The guidance process can be expressed as follows:

$$
z^h_u = z_u + \gamma E_{hdr}^l(z_h),\quad
z_h = \mathcal{E}_{HDR}(L_{sg}),
\tag{15}
$$

where $\gamma = 0.05$ denotes the guidance coefficient, $z^h_u$ and $z_u$ are intermediate vector representations in the U-Net, and $E_{hdr}$ denotes the latent HDR guidance layer.
$L_{sg}$ is a single-channel panorama, representing only color intensity and converted from the HDR illumination panorama in Stage I.
$\mathcal{E}_{HDR}$ has the same structure with $\mathcal{E}_{LDR}$ and is trained separately to learn the processing of HDR inputs.
Furthermore, the cross-attention layer [67] in the U-Net is represented as follows:

$$
\begin{aligned}
\text{Attention}(Q,K,V)=\text{softmax}\left(QK^T/\sqrt{d}\right)\cdot V,\\
\text{with}\quad Q=\mathbf{q}\cdot{z^h_u}, K=\mathbf{k}\cdot{z_h}, V=\mathbf{v}\cdot{z_h}.
\end{aligned}
\tag{16}
$$

where $\mathbf{q},\mathbf{k},\mathbf{v}$ denotes the learnable projection matrices.
The loss function of our panoramic texture generation diffusion can be expressed as follows:

$$
\mathcal{L}_{LDM} = \mathbb{E}_{\mathcal{E}, cond, \epsilon \sim \mathcal{N}(0, 1), t}\left[ \Vert \epsilon - \epsilon_\theta(z_{t}, t, cond) \Vert_{2}^{2} \right],
\tag{17}
$$

where $\epsilon$ denotes the noise in the diffusion process.

Fig. 6 illustrates example results from this stage, where we compare our method with original LDMs [13] for inpainting, and the inpainting method LaMa [66].
This comparison aims to highlight differences between outpainting panoramas and regular image completion.
The results demonstrate that our method can better comprehend the unique projection structure of panoramas, generating richer details.
In contrast, LDM produces chaotic details, and LaMa fails to fill in larger areas adequately.

### 3.3. Stage III: HDR Reconstruction

Diffusion models typically handle Gaussian-distributed data, but HDR images exhibit a more complex distribution [7], deviating from standard Gaussian. Consequently, using diffusion models for HDR image generation often produces unsatisfactory results.
During training, diffusion models add Gaussian noise to images and learn to reverse this process. However, Gaussian noise is modeled within a standard dynamic range, which fails to capture the wide range of brightness presented in HDR images, resulting in a loss of detail in highly bright and dark areas.

Therefore, we propose an HDR reconstruction network named **HDRNet** to recover an HDR panorama from the LDR panorama generated in Stage II.
Our model uses the U-Net structure, as shown in Fig. 7, with the encoder part consisting of residual blocks.
IDNet processes the LDR panorama to obtain the illumination mask, which is then concatenated to serve as the input.
HDRNet is guided by two conditions. First, the HDR illumination panorama serves as the HDR condition, passing through an encoder with three convolution layers to produce a latent vector, which is concatenated with corresponding dimensions in HDRNet.
Next, the illumination mask, serving as the mask condition, is processed by a two-layer convolution encoder and multiplied element-wise with the intermediate results of HDRNet, resulting in the output of an HDR panorama.

![Figure 7: Overview of Stage III](/content/papers/TVCG2025/figures/network/stageIII.webp "layout:aside")

**Figure 7.** Overview of Stage III. In this stage, we enhance the dynamic range of the LDR panoramas obtained in Stage II, guided by the HDR illumination estimated in Stage I.

Fig. 8 presents example results from HDRNet.
We select LANet[58], an HDR enhancement method optimized for panoramas, to represent the direct enhancement of LDR panoramas, and compare it with our approach guided by illumination panoramas.
From the different exposure and rendering results, it can be observed that with the condition of HDR illumination, our method achieves more plausible predictions of light source positions and intensities, while maintaining better color fidelity.

![Figure 8: Visual comparison of the third-stage results with the state-of-the-art methods: Yu et al](/content/papers/TVCG2025/figures/network/stageIII_result.webp "layout:half")

**Figure 8.** Visual comparison of the third-stage results with the state-of-the-art methods: Yu *et al.* [58], Santos *et al.* [59], Text2Light [24], ExpandNet [56].

**Loss Functions.**
The loss in this stage is composed of an L2 distance loss and VGG perceptual loss [68],

$$
\mathcal{L}_{HDR} = w_{1}\mathcal{L}_{h} + w_{2}\mathcal{L}_{VGG},
\tag{18}
$$

where $w_{1}$, $w_{2}$ are set with 1 and 0.1, respectively.
We employ several losses for the color correction module training to produce a stable result. To obtain a similar illumination rather than absolute intensity, we adopt L2 loss in a logarithmic scale to measure the difference between the estimated HDR panorama and the GT HDR panorama.
The loss $L_h$ is defined as follows:

$$
\mathcal{L}_h = l_2(log(\hat{H}+1),log(H+1)),
\tag{19}
$$

where $\hat{H}$ is the predicted HDR panorama, $H$ is the corresponding GT HDR panorama.

## 4. Experiments

### 4.1. Dataset Construction

We train and test the network on the Laval Indoor HDR Dataset [43], using a resolution of $512 \times 256$.
The train-test split follows Gardner *et al.* [43], using 2000 HDR panoramas for training and 224 for testing.
Our dataset construction example is shown in Fig. 9.

![Figure 9: The construction process of our indoor dataset](/content/papers/TVCG2025/figures/dataset.webp "layout:half")

**Figure 9.** The construction process of our indoor dataset. Our method constructs the dataset exclusively using HDR panoramas. Each panorama is augmented by applying nine uniform rotations, resulting in a total of ten HDR panoramas. For each HDR panorama, we further perform operations such as cropping, illumination detection, and SG/ASG fitting. These processed images are then used as datasets for each stage.

We first perform tonemapping [69] on all HDR panoramas to produce LDR panoramas, which serve as ground truth for ASGNet and as input for Stage II and HDRNet.
From each LDR panorama, we crop 10 images with a $90^\circ$ field of view at a resolution of $256 \times 256$ to use as input for stage I.
To adjust the brightness of HDR panoramas for a more visually reasonable effect and ensure pixel values approximate a normal distribution in the range $(0,1)$, we scale the pixel values based on their luminance relationships.
We first compute the luminance map for each HDR panorama by weighting the RGB channels with (0.2126, 0.7152, 0.0722) for (R, G, B), respectively.
The pixel values in the luminance map are then sorted, and all pixel values are scaled such that the brightness of the top 2nd percentile is adjusted to 0.8, resulting in a visually balanced HDR panorama, which also serves as ground truth for HDRNet.
We then achieve illumination segmentation by setting all channel values of pixels in the range $(0,1]$ to $0$, while setting the remaining pixels to 1 to acquire an illumination mask, which is the ground truth for IDNet.

The parameters $\mathbf{F}$ of the ground truth SG and ASG lobes are fitted by solving a non-negative the least squares (NNLS) problem:

$$
\begin{aligned}
\hat{\mathbf{F}} = \mathop{\arg\min}_\mathbf{F}\sum_{p\in\Omega_E}(E(p) - L(P(p)))^2,
\end{aligned}
\tag{20}
$$

where $E$ represents the ground truth panorama, $\Omega_E$ denotes the set of pixels in $E$, and $P$ is the projection function that translates pixel coordinates $p$ to direction $v \in S^2$.
To enhance network robustness, we introduce random noise to each lobe's positional parameters. SG lobes are projected onto panoramas according to Eq. 2 serving as the HDR condition in Stage II and HDRNet, while ASG lobes, projected according to Eq. 5, are used as the LDR condition in Stage II.

### 4.2. Implementation Details

We train the three stages independently.
For Stage I, we first train the IDNet, followed by separately training the SGNet and ASGNet. We adopt the AdamW [70] optimizer and an initial learning rate of 0.001 (halved every 50 epochs).
We train the network for 150 epochs with a batch size of 32.
Finally, we fine-tune both networks simultaneously for 50 epochs, with a learning rate of $1 \times 10^{-5}$.
For Stage II, we first fine-tune all the VQ-based models for 50 epochs with a batch size of 2.
Then, for the panoramic texture generation diffusion, we initially use the mask condition and the LDR condition to fine-tune for 500 epochs.
Subsequently, we include the HDR condition for another 500 epochs fine-tuning, with a batch size of 4.
For Stage III, we use the same hyperparameters as in Stage I.
We train the full stages network on 4 NVIDIA 3090 GPUs, lasting 4 days.

### 4.3. Quantitative Evaluation

We select SOTA methods from recent years for comparison.
Among them, Gardner *et al.* [3] and Garon *et al.* [38] estimate only the lighting  parameters, Gardner *et al.* [43] and StyleLight[7] generate HDR panoramas directly, EMLight [8], Weber *et al.* [61] and EverLight[9] utilize the hybrid method.
We employ metrics including RMSE, si-RMSE [71], PSNR, and FID [72], selecting 224 test images for evaluation. We calculate the rendering results (LDR) on diffuse, glossy, and mirror materials, as shown in Fig. 10. For calculating FID, we use tonemapped panoramas.
Note that we use each method's original output resolution during rendering, and resample all images to $299 \times 299$ pixels for FID score calculation.

![Figure 10: Illustration of metric calculation](/content/papers/TVCG2025/figures/metric.webp "layout:half")

**Figure 10.** Illustration of metric calculation. We evaluate the accuracy of different methods by comparing the rendered results of HDR panoramas on three types of material spheres (diffuse, glossy, and mirror) with the ground truth. Additionally, we render the scene shown in (a) using HDR intensity derived from the panoramas after color information has been removed, focusing on the shadow rendering effects. The top-down view rendering result of scene (a) is shown in (b), while the transparent channel of the shadow catcher (c) contains only the rendered shadows.

To precisely quantify light source predictions, we introduce the **shadow displacement error (SDE)**  metric, focusing on shadow direction and area in HDR panorama-rendered 3D scenes.
In Fig. 10, we create shadows by setting a plane with a cylinder in a 3D scene, converting predicted and GT panoramas from RGB to luminance maps for HDR intensity.
The tone error is omitted, as other metrics suffice.
We implement shadow capture using Blender [73].
Initially, we set the plane as a shadow catcher and render an orthographic top view of the scene.
Masking the cylinder area, we use the alpha channel as a shadow map for shadow intensity.
Shadow displacement error comprises two elements: shadow position accuracy and area, defined by:

$$
\text{SDE} = \alpha \cdot \|\hat{S} - S\|_1 + \beta \cdot \frac{\max(\|\Theta(\hat{S})\|_1,\|\Theta(S)\|_1)}{\min(\|\Theta(\hat{S})\|_1,\|\Theta(S)\|_1)},
\tag{21}
$$

where $\alpha=0.2$, $\beta=0.8$. $\hat{S}$, and $S$ represent the HDR results rendered using the predicted panorama and the GT panorama, respectively.
The $\Theta$ function is employed to clip shadow values, filtering out vague or faint shadows.

The quantitative results in Tab. 1 show that IllumiDiff performs well across most metrics.
Although diffuse sphere rendering shows slight differences with lower texture requirements, our method achieves higher accuracy in RMSE and PSNR metrics due to the smoother quality of our results.
For glossy spheres, sensitive to light position and intensity, our method outperforms other panorama generation methods [43, 7] due to the HDR condition from Stage I.
In mirror spheres, methods incorporating texture generation [9, 7] perform better, while our approach leads in all metrics, notably in FID.
In the SDE metric, our approach and others with strong HDR effects [8, 7] show advantages.

**Table 1.** Quantitative comparison results on our test dataset. Some metrics calculate the rendering results of three different material spheres: D (diffuse), G (glossy), and M (mirror). $\uparrow$ indicates that higher values are better and $\downarrow$ indicates that lower values are better. The best results are marked in bold, and the second-best results are underlined.

| **Metrics** | RMSE\(\downarrow\) / D | RMSE\(\downarrow\) / G | RMSE\(\downarrow\) / M | si-RMSE\(\downarrow\) / D | si-RMSE\(\downarrow\) / G | si-RMSE\(\downarrow\) / M | PSNR\(\uparrow\) / D | PSNR\(\uparrow\) / G | PSNR\(\uparrow\) / M | FID\(\downarrow\) | SDE\(\downarrow\) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Gardner'19 [3] | 0.201 | 0.210 | $\underline{0.207}$ | 0.147 | 0.185 | 0.198 | 13.95 | 13.54 | 13.67 | 407.35 | 0.390 |
| Garon'19 [38] | $\underline{0.146}$ | 0.197 | 0.228 | **0.123** | 0.182 | 0.214 | $\underline{16.70}$ | 13.55 | 12.85 | 360.85 | 0.459 |
| Gardner'17 [43] | 0.264 | 0.257 | 0.275 | 0.179 | 0.195 | 0.217 | 11.58 | 11.80 | 11.23 | 323.24 | 0.449 |
| StyleLight [7] | 0.186 | 0.233 | 0.249 | 0.157 | 0.204 | 0.235 | 14.59 | 12.65 | 12.08 | $\underline{137.74}$ | 0.357 |
| EMLight [8] | 0.159 | 0.207 | 0.214 | 0.138 | 0.192 | 0.207 | 15.96 | 13.68 | 13.35 | 219.06 | **0.345** |
| Weber'22 [61] | 0.156 | 0.199 | $\underline{0.207}$ | $\underline{0.126}$ | $\underline{0.174}$ | $\underline{0.195}$ | 16.05 | 14.02 | $\underline{13.68}$ | 215.94 | 0.372 |
| EverLight [9] | 0.162 | $\underline{0.192}$ | 0.230 | 0.141 | 0.178 | 0.217 | 15.82 | **14.33** | 12.75 | 141.16 | 0.398 |
| **Ours** | **0.142** | **0.161** | **0.182** | 0.130 | **0.154** | **0.178** | **16.97** | $\underline{14.31}$ | **14.21** | **118.49** | $\underline{0.351}$ |

We use Mean Absolute Error (MAE), si-RMSE, and Shadow Displacement Error (SDE) to evaluate the performance of various LDR-to-HDR methods on the test set.
As shown in Tab. 2, our method outperforms others across all metrics, due to the effective determination of light source positions using mask conditions and efficient dynamic range enhancement through HDR conditions.
In contrast, Text2Light [24] and ExpandNet [56] fail to identify light sources as masks, resulting in lower performance in MAE and si-RMSE. Additionally, the dynamic range reconstructed by Santos *et al.* [59] and ExpandNet is lower, as reflected in higher SDE values.

**Table 2.** Quantitative comparison results on Stage III. $\uparrow$ indicates that higher values are better and $\downarrow$ indicates that lower values are better. The best results are marked in bold.

| **Settings** | MAE\(\downarrow\) | si-RMSE\(\downarrow\) | SDE\(\downarrow\) |
| --- | --- | --- | --- |
| Santos’20 [59] | 0.397 | 4.91 | 0.472 |
| ExpandNet [56] | 0.488 | 4.47 | 0.494 |
| LANet [58] | 0.392 | 3.88 | 0.311 |
| Text2Light [24] | 0.452 | 4.70 | 0.398 |
| Ours | **0.275** | **3.39** | **0.285** |

### 4.4. Qualitative Evaluation

We conduct qualitative experiments to demonstrate the universality and robustness of our method with various materials.
As shown in Fig. 11, IllumiDiff predicts HDR panoramas with realistic light sources and illumination distributions.
In contrast, Gardner *et al.* [43] lacks sufficient conditions and captures only the main light source.
Parametric methods [3, 38] effectively estimate illumination but lack texture details.
GAN-based methods often yield distorted results that are challenging to control. For instance, EMLight [8] shows distortions in structure and Weber *et al.* [61] produces few texture details.
StyleLight [7] and EverLight [9] struggle with uncontrollable textures beyond the area of the input image.

![Figure 11: Visual comparison of generated panoramas and sphere rendering results](/content/papers/TVCG2025/figures/pano_com.webp)

**Figure 11.** Visual comparison of generated panoramas and sphere rendering results. Each two rows form a set of results, comparing with the state-of-the-art methods: Gardner *et al.* [43], Gardner *et al.* [3], Garon *et al.* [38], EMLight [8], StyleLight [7], Weber *et al.* [61] and EverLight [9]. Below each panorama, we display rendering effects on spheres with different materials.

To evaluate our predicted HDR panoramas, we rendered spheres with different materials (diffuse, glossy, mirror), as shown in Fig. 11.
Due to the rich texture details, our results exhibit highly realistic reflections in mirror spheres.
In contrast, methods [43, 3, 38] lack texture details, and GAN-based approaches [8, 61, 7, 9] generate varying degrees of detail, thereby enhancing the realism of the renderings.
However, our mirror spheres display smoother reflections, and glossy spheres appear more realistic as a result of our HDR reconstruction.

We render various embedded 3D objects with the predicted HDR panorama across different indoor scenes.
Since only Gardner *et al.* [3] and Garon *et al.* [38] consider spatial variability, we apply a warp transformation [43] to all methods to replicate illumination at the object's location.
Results in Fig. 12 illustrate that for objects with complex materials, the position, intensity, and tone of light sources, as well as environmental textures, significantly impact the realism of the embedded object.
As a result, each method has its own strengths and weaknesses. Overall, our rendering results are closer to the GT, though there are minor inconsistencies in the prediction of light source intensity.

![Figure 12: Visual comparison of the effects of 3D object insertion](/content/papers/TVCG2025/figures/oi_com.webp)

**Figure 12.** Visual comparison of the effects of 3D object insertion. Each two rows form a set of results, comparing with the state-of-the-art methods including Gardner *et al.* [43], Gardner *et al.* [3], Garon *et al.* [38], EMLight [8], StyleLight [7], Weber *et al.* [61] and EverLight [9]. The top-left corner of each rendered image displays the panorama predicted by the corresponding method. For actual rendering, each panorama was warped to simulate the illumination corresponding to the insertion point's spatial location. Please zoom in on the page to view the details.

### 4.5. Results in Specific Scenes

**Challenging scenes.**
Fig. 13 illustrates some of the more extreme scenes from the test set. In the first scene, windows dominate the area, showing mostly outdoor content. The second scene features a plain wall with no discernible content, presenting a uniform color surface. These scenes provide little valuable information for indoor illumination estimation, relying heavily on the generalization capability of the dataset. Despite this, our method provides reasonably illumination estimates in these challenging scenes.

![Figure 13: Results on specific scenes](/content/papers/TVCG2025/figures/different_scenes.webp)

**Figure 13.** Results on specific scenes. The top two groups correspond to challenging scenes, with inputs derived from the test set. The middle two groups represent in-the-wild indoor scenes, where the inputs were captured independently. The bottom two groups illustrate outdoor scenes, with inputs also independently captured.

**In-the-wild Scenes.**
Fig. 13 also shows illumination estimation results on in-the-wild images captured during our user study. These results indicate that our method exhibits generalization capability due to the pre-trained LDM model. However, when the test images significantly differ from our training set, some generated details may appear blurry. Nonetheless, our lighting and tone remain reasonable with a strong HDR effect.

**Outdoor scenes.**
Additionally, Fig. 13 presents results for outdoor scenes obtained using models trained exclusively on indoor datasets. The results demonstrate that our illumination method can also be applied to certain outdoor scenes. However, our LDM model has not been fine-tuned for outdoor environments, which introduces specific limitations.
One of the primary challenges in outdoor lighting estimation lies in predicting sunlight. Strong sunlight scenarios exhibit extremely high dynamic ranges, which highlights a limitation of our method. Additionally, our lighting representation is specifically designed for indoor scenes, utilizing a multi-light source representation (12 SG lobes), which is less suitable for outdoor environments, such as single-light-source scenes dominated by sunlight or overcast conditions with no distinct light sources.

### 4.6. Ablation Study

**Study on Lighting Presentation.**
To validate the effectiveness of our lighting representation in Stage I, we conduct detailed comparisons of SGs and ASGs in fitting different lighting scenarios.
As shown in Fig. 14, it is evident that SG has the advantage of representing HDR light sources, while ASG is better at representing LDR textures.
Moreover, employing 128 fixed ASG lobes effectively captures the overall texture and tone of the LDR panorama, significantly outperforming the results of ASG with free lobes and the SG method.
Due to the weak fitting ability of isotropic spherical Gaussians, it tends to generate large and rough light sources.

![Figure 14: Visual comparison of the fitting capability of different illumination representations](/content/papers/TVCG2025/figures/light_present.webp)

**Figure 14.** Visual comparison of the fitting capability of different illumination representations. The first row shows the fitting results of LDR environmental texture images, focusing on the texture details and color. The second row shows the fitting results of HDR illumination segmentation images, focusing on the light source size and intensity. Our chosen method is highlighted with a green box.

To further validate the selection of the number of SG and ASG lobes, we retrain the model by both increasing and decreasing the number of lobes and re-fitting the corresponding GT lobe parameters.
We then calculate the metrics for each number of lobes using the test data sets, with the results presented in Tab. 3.
The results suggest that reducing SG or ASG lobes will lead to a decline in various metrics, while adding more lobes yields minimal improvements.
This is likely due to the limited capacity of DenseNet [63] to accurately predict additional parameters, which raises the likelihood of inaccuracies.
Moreover, fitting additional lobes significantly increases processing time (over 10 seconds per image), limiting dataset scalability.
Thus, we select 12 SG lobes for light sources and 128 ASG lobes for environment textures to balance the number of parameters with fitting capability.

**Table 3.** Ablation study evaluation results on the number of SG and ASG lobes used in our illumination representation, with the chosen quantities for our method marked in bold. $\uparrow$ indicates that higher values are better and $\downarrow$ indicates that lower values are better.

| **Settings** | RMSE\(\downarrow\) | si-RMSE\(\downarrow\) | PSNR\(\uparrow\) | FID\(\downarrow\) | SDE\(\downarrow\) |
| --- | --- | --- | --- | --- | --- |
| 6 SGs | 0.133 | 0.129 | 18.73 | - | 0.347 |
| **12 SGs** | 0.129 | 0.125 | 18.90 | - | 0.285 |
| 24 SGs | 0.128 | 0.125 | 18.98 | - | 0.277 |
| 64 ASGs | 0.261 | 0.257 | 13.90 | 356.11 | - |
| **128 ASGs** | 0.234 | 0.228 | 14.71 | 271.95 | - |
| 256 ASGs | 0.225 | 0.219 | 14.98 | 259.33 | - |

**Study on SG Spatial Pairing Loss.**
To verify the effect of $\mathcal{L}_{SP}$ on SGNet training, we conducted a comparative experiment by removing the spatial pairing operation.
As illustrated in Fig. 16, we evaluated the $\mathcal{L}_{pano}$ value before and after this removal.
Notably, excluding the spatial pairing operation led to a significant increase in $\mathcal{L}_{pano}$, which only reached the initial stage loss value with $\mathcal{L}_{SP}$ after approximately 100 epochs.
With the pairing operation, the SG parameters progressively converge towards the nearest GT parameters, rather than randomly matching them.

![Figure 16: Evolution of training loss over the number of epochs with or without SG space pair loss.](/content/papers/TVCG2025/figures/ablation/space_sg_loss.webp "layout:half")

**Figure 16.** Evolution of training loss over the number of epochs with or without SG space pair loss.

**Study on Conditional Panorama Generation.**
To validate the effectiveness of each component in Stage II, we employ the original LDM model [13], fine-tuning with LDR texture condition, fine-tuning with HDR illumination condition, and the full condition model, as shown in Fig. 15.
The original LDM model without condition struggles to complete the panorama based on input from smaller regions.
Fine-tuning with LDR panorama data significantly enhances the model's understanding of panorama structure and texture details.
The LDR texture condition effectively guides the LDM in generating rich textures but struggles with light source positioning.
The HDR illumination condition produced lighting at specified positions but caused tone and structure issues in other areas, due to the small guided region.
In contrast, the full-condition model balanced both light sources and texture details, demonstrating greater stability and fewer random errors.

![Figure 15: Visual results of the Stage II ablation experiments](/content/papers/TVCG2025/figures/ablation/stageii_ablation.webp)

**Figure 15.** Visual results of the Stage II ablation experiments. The LDR condition plays a critical role in determining the tone and rough texture distribution of the generated panoramas.

**Study on Accuracy of Light Source Positions.**
The accuracy of light source prediction is influenced by different factors at each stage. Specifically, in Stage I, the illumination is primarily governed by the HDR condition predicted by SGNet. The accuracy of the light source prediction heavily depends on the precision of the spherical Gaussian parameters prediction.
In Stage II, since our latent diffusion model is trained in LDR space, the partially white results from LDR texture are often interpreted as light sources by LDM. If there is a significant discrepancy between the white regions predicted by ASGs and the positions of SGs, multiple light sources may appear. Besides, LDM lacks the capability to predict light sources and requires the HDR condition to determine the light source positions and the LDR texture to establish the tone.
In Stage III, HDR reconstruction is performed on the output from Stage II. Although HDR conditions are used as one of the guiding factors in this stage, their primary role is to control the dynamic range. The positions of the light sources are pre-predicted by IDNet, and the regions without light sources are masked during the prediction process. Consequently, the HDR conditions do not influence the light source positions in this stage, the final positions of the light sources are directly affected by the predictions made by IDNet.

Fig. 17 illustrates an example where the predicted LDR texture from Stage I is kept fixed, while the HDR illumination has 3 variations: the predicted illumination, a randomly selected similar illumination, and an illumination fitted from the ground truth panorama. These variations are used as inputs for Stage II. In Stage II results, some original light sources are omitted, and brighter regions in the LDR texture may be misinterpreted as light sources. Stage III then re-evaluates and reconstructs the light sources, ensuring that tone and shadow directions remain consistent despite variations in the input light sources. In conclusion, light source prediction accuracy is influenced by multiple factors across all stages, with HDR conditions playing a critical role.

![Figure 17: Results on different given HDR illustrations](/content/papers/TVCG2025/figures/ablation/accuracy.webp "layout:half")

**Figure 17.** Results on different given HDR illustrations. The first row presents the reference GT image, the LDR texture predicted in Stage I, and the GT rendering result. The second to fourth rows illustrate the prediction results at each stage under different HDR illuminations. Specifically, the second row corresponds to the HDR illumination predicted in Stage I, the third row represents another similar predicted illumination from the test set, and the fourth row utilizes HDR illumination fitted from the ground truth.

**Study on HDR Reconstruction.**
We evaluate the performance of different variation of Stage III.
As shown in Tab. 4, HDR results are less effective without conditional guidance, and the best results are achieved under full conditions. Applying the mask condition significantly improves all metrics by constraining the HDRNet reconstruction area, effectively eliminating regions with irregular tones and brightness. Adding the HDR condition further enhances metrics by providing HDRNet with light source position and intensity, thus reducing abnormal pixel values.

**Table 4.** Ablation study evaluation results on the impact of different conditions on the model in stage III. $\uparrow$ indicates that higher values are better and $\downarrow$ indicates that lower values are better. The best results are marked in bold.

| Settings | MAE\(\downarrow\) | RMSE\(\downarrow\) | SDE\(\downarrow\) |
| --- | --- | --- | --- |
| w/o condition | 0.179 | 0.253 | 0.473 |
| w/o mask condition | 0.143 | 0.177 | 0.385 |
| w/o HDR condition | 0.087 | 0.097 | 0.316 |
| full condition | **0.063** | **0.080** | **0.285** |

### 4.7. User Study

To showcase the realism of our renderings, we placed 3D models in 30 random indoor test images and 10 wild images collected from the internet.
We then surveyed 50 participants to assess whether these images appeared realistic or synthetic.
Models were embedded at one location in 25 images and at multiple locations in 15 images.
Fig. 18 illustrates several HDR panoramas estimated from in-the-wild images and corresponding object insertion results.
Each participant reviewed 10 images across two experiments.
In Experiment A, participants categorized 5 images as real, uncertain, or synthetic.
In Experiment B, participants identified the number of embedded locations (0, 1, or \(\geq\)2) in another 5 images.
The results in Fig. 18 show that in Experiment A, only 32.5%of images were correctly identified by most (over 60%) participants, while 22.5%were misclassified.
In Experiment B, participants accurately assessed the number of embedded objects in just 30%of the images, with most still being difficult to discern.
The two experiments demonstrate the practical applicability of our method, achieving a highly realistic 3D object compositing effect and robustness with wild images.

![Figure 18: Examples and results from the user study](/content/papers/TVCG2025/figures/user_study.webp "layout:half")

**Figure 18.** Examples and results from the user study. The images and the HDR panoramas on the top are used in the user study, with the red box indicating the embedded 3D model. The pie charts represent the results of the two experiments.

### 4.8. Limitations

Our method typically generates panoramas with a realistic distribution of illumination.
However, for some scenes with extreme brightness, our method may fail.
In these scenes, the dynamic range (the ratio between the brightest and darkest pixel values) can exceed 100,000.
Additionally, the distribution of luminance values is extremely uneven, with only the direct light source exhibiting high brightness, accounting for less than 1%of the total pixels.
Since these direct light sources often appear at the top of the scene and rarely in the local input view, it is challenging for our network to infer their presence.
For example, in Fig. 19, the GT dynamic range reaches 342,000. Two extremely bright direct light sources are located at the top, while the remaining pixels consist of relatively dim indirect lighting.
Although our method predicts an inaccurate illumination distribution and a lower dynamic range, it still approximates the overall tones.
Similarly, for outdoor scenes, due to significant variations in outdoor lighting conditions, our method struggles to achieve the ideal dynamic range in scenes with intense sunlight.

![Figure 19: The failed case: extremely bright light sources outside the field of view cannot be accurately predicted.](/content/papers/TVCG2025/figures/limitations.webp "layout:half")

**Figure 19.** The failed case: extremely bright light sources outside the field of view cannot be accurately predicted.

Moreover, since our method is multi-stage, the performance of subsequent stages depends on the output of previous stages. Therefore, any errors occurring in Stage I are passed on to later stages, resulting in error accumulation. However, in most cases, Stage II and Stage III are able to effectively utilize the illumination conditions provided by Stage I.
Additionally, since the generated HDR panorama has rich texture details, which will help to mitigate errors caused by inaccurate illumination distribution predictions when rendering 3D objects, particularly for those with highly reflective materials, as shown in the rendering result in Fig. 19.

## 5. Conclusion and Future Work

In this paper, we introduce IllumiDiff, a multi-stage framework to generate a high-quality HDR panorama from a single indoor image, featuring both detailed environment textures and well-distributed illumination.
Combining SGs and ASGs representations, we predict a more comprehensive illumination distribution.
Leveraging the powerful generative capabilities of diffusion models, our panoramas exhibit a clear structure with smooth and rich details.
Moreover, our panoramas have realistic illumination due to the illumination guidance throughout the panorama generation and HDR reconstruction stages.
Extensive experiments demonstrate that IllumiDiff achieves state-of-the-art performance, providing photorealistic illumination for rendering embedded 3D objects.

Our current method takes a single image as input.
Although this type of input is easy to obtain and widely applicable, the limited amount of useful information it provides constrains illumination estimation accuracy.
In the future, we will explore using depth information as additional input, which could help us generate panoramas corresponding to different spatial locations and address occlusion issues.
Additionally, video sequences can provide more comprehensive information about the scene, which can help estimate more precise illumination and generate more realistic panoramas.
We will use video inputs to explore the potential of diffusion models in generating spatiotemporally consistent panoramic sequences.

## Acknowledgments

This work is partially supported by the National Natural Science Foundation of China (No.61972298 and No.62372336).

## References

[1] Hold-Geoffroy, Yannick; Sunkavalli, Kalyan; Hadap, Sunil; Gambaretto, Emiliano; Lalonde, Jean-François. **Deep outdoor illumination estimation.** *Proceedings of the IEEE conference on computer vision and pattern recognition*, 7312–7321, 2017.

[2] Hold-Geoffroy, Yannick; Athawale, Akshaya; Lalonde, Jean-François. **Deep sky modeling for single image outdoor lighting estimation.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 6927–6935, 2019.

[3] Gardner, Marc-André; Hold-Geoffroy, Yannick; Sunkavalli, Kalyan; Gagné, Christian; Lalonde, Jean-François. **Deep parametric indoor lighting estimation.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 7175–7183, 2019.

[4] Bai, Jiayang; Guo, Jie; Wang, Chenchen; Chen, Zhenyu; He, Zhen; Yang, Shan; Yu, Piaopiao; Zhang, Yan; Guo, Yanwen. **Deep graph learning for spatially-varying indoor lighting prediction.** *Science China Information Sciences*, 66, 3, 132106, 2023.

[5] Goodfellow, Ian; Pouget-Abadie, Jean; Mirza, Mehdi; Xu, Bing; Warde-Farley, David; Ozair, Sherjil; Courville, Aaron; Bengio, Yoshua. **Generative adversarial nets.** *Advances in neural information processing systems*, 27, 2014.

[6] Song, Shuran; Funkhouser, Thomas. **Neural illumination: Lighting prediction for indoor environments.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 6918–6926, 2019.

[7] Wang, Guangcong; Yang, Yinuo; Loy, Chen Change; Liu, Ziwei. **Stylelight: Hdr panorama generation for lighting estimation and editing.** *Computer Vision–ECCV 2022: 17th European Conference, Tel Aviv, Israel, October 23–27, 2022, Proceedings, Part XV*, 477–492, 2022.

[8] Zhan, Fangneng; Zhang, Changgong; Yu, Yingchen; Chang, Yuan; Lu, Shijian; Ma, Feiying; Xie, Xuansong. **EMLight: Lighting Estimation via Spherical Distribution Approximation.** *Proceedings of the AAAI Conference on Artificial Intelligence*, 2021.

[9] Dastjerdi, Mohammad Reza Karimi; Eisenmann, Jonathan; Hold-Geoffroy, Yannick; Lalonde, Jean-François. **EverLight: Indoor-outdoor editable HDR lighting estimation.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 7420–7429, 2023.

[10] Ho, Jonathan; Jain, Ajay; Abbeel, Pieter. **Denoising diffusion probabilistic models.** *Advances in Neural Information Processing Systems*, 33, 6840–6851, 2020.

[11] Wang, Jiaping; Ren, Peiran; Gong, Minmin; Snyder, John; Guo, Baining. **All-frequency rendering of dynamic, spatially-varying reflectance.** *ACM SIGGRAPH Asia 2009 papers*, 1–10, 2009.

[12] Kun Xu; Wei-Lun Sun; Zhao Dong; Dan-Yong Zhao; Run-Dong Wu; Shi-Min Hu. **Anisotropic Spherical Gaussians.** *ACM Transactions on Graphics*, 32, 6, 209:1–209:11, 2013.

[13] Rombach, Robin; Blattmann, Andreas; Lorenz, Dominik; Esser, Patrick; Ommer, Björn. **High-resolution image synthesis with latent diffusion models.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 10684–10695, 2022.

[14] Sengupta, Soumyadip; Gu, Jinwei; Kim, Kihwan; Liu, Guilin; Jacobs, David W; Kautz, Jan. **Neural inverse rendering of an indoor scene from a single image.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 8598–8607, 2019.

[15] Li, Zhengqin; Shafiei, Mohammad; Ramamoorthi, Ravi; Sunkavalli, Kalyan; Chandraker, Manmohan. **Inverse rendering for complex indoor scenes: Shape, spatially-varying lighting and svbrdf from a single image.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 2475–2484, 2020.

[16] Zhang, Kai; Luan, Fujun; Wang, Qianqian; Bala, Kavita; Snavely, Noah. **Physg: Inverse rendering with spherical gaussians for physics-based material editing and relighting.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 5453–5462, 2021.

[17] Zhang, Xiuming; Srinivasan, Pratul P; Deng, Boyang; Debevec, Paul; Freeman, William T; Barron, Jonathan T. **Nerfactor: Neural factorization of shape and reflectance under an unknown illumination.** *ACM Transactions on Graphics (ToG)*, 40, 6, 1–18, 2021.

[18] Liu, Daquan; Long, Chengjiang; Zhang, Hongpan; Yu, Hanning; Dong, Xinzhi; Xiao, Chunxia. **Arshadowgan: Shadow generative adversarial network for augmented reality in single light scenes.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 8139–8148, 2020.

[19] Bao, Zhongyun; Long, Chengjiang; Fu, Gang; Liu, Daquan; Li, Yuanzhen; Wu, Jiaming; Xiao, Chunxia. **Deep Image-based Illumination Harmonization.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 18542–18551, 2022.

[20] Zhou, Jing; Yu, Ziqi; Bao, Zhongyun; Fu, Gang; He, Weilei; Liang, Chao; Xiao, Chunxia. **Foreground Harmonization and Shadow Generation for Composite Image.** *ACM Multimedia 2024*, 2024.

[21] Yu, Ziqi; Zhou, Jing; Bao, Zhongyun; Fu, Gang; He, Weilei; Liang, Chao; Xiao, Chunxia. **CFDiffusion: Controllable Foreground Relighting in Image Compositing via Diffusion Model.** *ACM Multimedia 2024*, 2024.

[22] Liu, Yunfei; Li, Yu; You, Shaodi; Lu, Feng. **Unsupervised learning for intrinsic image decomposition from a single image.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 3248–3257, 2020.

[23] Zhang, Ling; Long, Chengjiang; Zhang, Xiaolong; Xiao, Chunxia. **Ris-gan: Explore residual and illumination with generative adversarial networks for shadow removal.** *Proceedings of the AAAI Conference on Artificial Intelligence*, 34, 07, 12829–12836, 2020.

[24] Chen, Zhaoxi; Wang, Guangcong; Liu, Ziwei. **Text2light: Zero-shot text-driven hdr panorama generation.** *ACM Transactions on Graphics (TOG)*, 41, 6, 1–16, 2022.

[25] Wang, Hai; Xiang, Xiaoyu; Fan, Yuchen; Xue, Jing-Hao. **Customizing 360-degree panoramas through text-to-image diffusion models.** *Proceedings of the IEEE/CVF Winter Conference on Applications of Computer Vision*, 4933–4943, 2024.

[26] Srinivasan, Pratul P; Mildenhall, Ben; Tancik, Matthew; Barron, Jonathan T; Tucker, Richard; Snavely, Noah. **Lighthouse: Predicting lighting volumes for spatially-coherent illumination.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 8080–8089, 2020.

[27] Choi, JunYong; Lee, SeokYeong; Park, Haesol; Jung, Seung-Won; Kim, Ig-Jae; Cho, Junghyun. **MAIR: Multi-View Attention Inverse Rendering with 3D Spatially-Varying Lighting Estimation.** *2023 IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)*, 8392–8401, 2023.

[28] Xing, Guanyu; Liu, Yanli; Ling, Haibin; Granier, Xavier; Zhang, Yanci. **Automatic spatially varying illumination recovery of indoor scenes based on a single RGB-D image.** *IEEE Transactions on visualization and computer graphics*, 26, 4, 1672–1685, 2018.

[29] Zhao, Yiqin; Guo, Tian. **Pointar: Efficient lighting estimation for mobile augmented reality.** *Computer Vision–ECCV 2020: 16th European Conference, Glasgow, UK, August 23–28, 2020, Proceedings, Part XXIII 16*, 678–693, 2020.

[30] Li, Zhengqin; Yu, Li; Okunev, Mikhail; Chandraker, Manmohan; Dong, Zhao. **Spatiotemporally Consistent HDR Indoor Lighting Estimation.** *ACM Transactions on Graphics*, 2023.

[31] Barron, Jonathan T; Malik, Jitendra. **Intrinsic scene properties from a single rgb-d image.** *Proceedings of the IEEE Conference on Computer Vision and Pattern Recognition*, 17–24, 2013.

[32] Karsch, Kevin; Hedau, Varsha; Forsyth, David; Hoiem, Derek. **Rendering synthetic objects into legacy photographs.** *ACM Transactions on Graphics (TOG)*, 30, 6, 1–12, 2011.

[33] Karsch, Kevin; Sunkavalli, Kalyan; Hadap, Sunil; Carr, Nathan; Jin, Hailin; Fonte, Rafael; Sittig, Michael; Forsyth, David. **Automatic scene inference for 3d object compositing.** *ACM Transactions on Graphics (TOG)*, 33, 3, 1–15, 2014.

[34] Liao, Zicheng; Karsch, Kevin; Forsyth, David. **An approximate shading model for object relighting.** *Proceedings of the IEEE conference on Computer Vision and Pattern Recognition*, 5307–5314, 2015.

[35] Tsai, Yu-Ting; Shih, Zen-Chung. **All-frequency precomputed radiance transfer using spherical radial basis functions and clustered tensor approximation.** *ACM Transactions on graphics (TOG)*, 25, 3, 967–976, 2006.

[36] Li, Mengtian; Guo, Jie; Cui, Xiufen; Pan, Rui; Guo, Yanwen; Wang, Chenchen; Yu, Piaopiao; Pan, Fei. **Deep spherical gaussian illumination estimation for indoor scene.** *Proceedings of the 1st ACM International Conference on Multimedia in Asia*, 1–6, 2019.

[37] Ruofan Liang; Zan Gojcic; Merlin Nimier-David; David Acuna; Nandita Vijaykumar; Sanja Fidler; Zian Wang. **Photorealistic Object Insertion with Diffusion-Guided Inverse Rendering.** *ECCV*, 2024.

[38] Garon, Mathieu; Sunkavalli, Kalyan; Hadap, Sunil; Carr, Nathan; Lalonde, Jean-François. **Fast spatially-varying indoor lighting estimation.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 6908–6917, 2019.

[39] Müller, Claus. **Spherical harmonics.** *Springer*, 17, 2006.

[40] Liu, Celong; Wang, Lingyu; Li, Zhong; Quan, Shuxue; Xu, Yi. **Real-time lighting estimation for augmented reality via differentiable screen-space rendering.** *IEEE Transactions on Visualization and Computer Graphics*, 29, 4, 2132–2145, 2022.

[41] Zhan, Fangneng; Zhang, Changgong; Hu, Wenbo; Lu, Shijian; Ma, Feiying; Xie, Xuansong; Shao, Ling. **Sparse needlets for lighting estimation with spherical transport loss.** *Proceedings of the IEEE/CVF International Conference on Computer Vision*, 12830–12839, 2021.

[42] Graps, Amara. **An introduction to wavelets.** *IEEE computational science and engineering*, 2, 2, 50–61, 1995.

[43] Gardner, Marc-André; Sunkavalli, Kalyan; Yumer, Ersin; Shen, Xiaohui; Gambaretto, Emiliano; Gagné, Christian; Lalonde, Jean-François. **Learning to Predict Indoor Illumination from a Single Image.** *ACM Transactions on graphics (SIGGRAPH Asia)*, 36, 6, 2017.

[44] Chalmers, Andrew; Zhao, Junhong; Medeiros, Daniel; Rhee, Taehyun. **Reconstructing reflection maps using a stacked-CNN for mixed reality rendering.** *IEEE Transactions on Visualization and Computer Graphics*, 27, 10, 4073–4084, 2020.

[45] Zhao, Junhong; Chalmers, Andrew; Rhee, Taehyun. **Adaptive light estimation using dynamic filtering for diverse lighting conditions.** *IEEE Transactions on Visualization and Computer Graphics*, 27, 11, 4097–4106, 2021.

[46] LeGendre, Chloe; Ma, Wan-Chun; Fyffe, Graham; Flynn, John; Charbonnel, Laurent; Busch, Jay; Debevec, Paul. **Deeplight: Learning illumination for unconstrained mobile mixed reality.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 5918–5928, 2019.

[47] Somanath, Gowri; Kurz, Daniel. **HDR environment map estimation for real-time augmented reality.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 11298–11306, 2021.

[48] Phongthawee, Pakkapon; Chinchuthakun, Worameth; Sinsunthithet, Nontaphat; Jampani, Varun; Raj, Amit; Khungurn, Pramook; Suwajanakorn, Supasorn. **Diffusionlight: Light probes for free by painting a chrome ball.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 98–108, 2024.

[49] Xiao, Jianxiong; Ehinger, Krista A; Oliva, Aude; Torralba, Antonio. **Recognizing scene viewpoint using panoramic place representation.** *2012 IEEE Conference on Computer Vision and Pattern Recognition*, 2695–2702, 2012.

[50] Wang, Jionghao; Chen, Ziyu; Ling, Jun; Xie, Rong; Song, Li. **360-Degree Panorama Generation from Few Unregistered NFoV Images.** *arXiv preprint arXiv:2308.14686*, 2023.

[51] Zhang, Cheng; Wu, Qianyi; Gambardella, Camilo Cruz; Huang, Xiaoshui; Phung, Dinh; Ouyang, Wanli; Cai, Jianfei. **Taming Stable Diffusion for Text to 360 Panorama Image Generation.** *Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition*, 6347–6357, 2024.

[52] Park, Jinwoo; Park, Hunmin; Yoon, Sung-Eui; Woo, Woontack. **Physically-inspired deep light estimation from a homogeneous-material object for mixed reality lighting.** *IEEE Transactions on Visualization and Computer Graphics*, 26, 5, 2002–2011, 2020.

[53] Bai, Jiayang; He, Zhen; Yang, Shan; Guo, Jie; Chen, Zhenyu; Zhang, Yan; Guo, Yanwen. **Local-to-Global Panorama Inpainting for Locale-Aware Indoor Lighting Prediction.** *IEEE Transactions on Visualization and Computer Graphics*, 2023.

[54] Liu, Yu-Lun; Lai, Wei-Sheng; Chen, Yu-Sheng; Kao, Yi-Lung; Yang, Ming-Hsuan; Chuang, Yung-Yu; Huang, Jia-Bin. **Single-image HDR reconstruction by learning to reverse the camera pipeline.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 1651–1660, 2020.

[55] Le, Phuoc-Hieu; Le, Quynh; Nguyen, Rang; Hua, Binh-Son. **Single-image hdr reconstruction by multi-exposure generation.** *Proceedings of the IEEE/CVF winter conference on applications of computer vision*, 4063–4072, 2023.

[56] Marnerides, Demetris; Bashford-Rogers, Thomas; Hatchett, Jonathan; Debattista, Kurt. **Expandnet: A deep convolutional neural network for high dynamic range expansion from low dynamic range content.** *Computer Graphics Forum*, 37, 2, 37–49, 2018.

[57] Cheng, Haojie; Xu, Chunxiao; Wang, Jiajun; Chen, Zhenxin; Zhao, Lingxiao. **Fast and accurate illumination estimation using LDR panoramic images for realistic rendering.** *IEEE Transactions on Visualization and Computer Graphics*, 29, 12, 5235–5249, 2022.

[58] Yu, Hanning; Liu, Wentao; Long, Chengjiang; Dong, Bo; Zou, Qin; Xiao, Chunxia. **Luminance Attentive Networks for HDR Image and Panorama Reconstruction.** *Computer Graphics Forum*, 40, 7, 181–192, 2021.

[59] Santos, Marcel Santana; Ren, Tsang Ing; Kalantari, Nima Khademi. **Single image HDR reconstruction using a CNN with masked features and perceptual loss.** *ACM Transactions on Graphics (TOG)*, 39, 4, 80–1, 2020.

[60] Zhan, Fangneng; Yu, Yingchen; Zhang, Changgong; Wu, Rongliang; Hu, Wenbo; Lu, Shijian; Ma, Feiying; Xie, Xuansong; Shao, Ling. **Gmlight: Lighting estimation via geometric distribution approximation.** *IEEE Transactions on Image Processing*, 31, 2268–2278, 2022.

[61] Weber, Henrique; Garon, Mathieu; Lalonde, Jean-François. **Editable indoor lighting estimation.** *Computer Vision–ECCV 2022: 17th European Conference, Tel Aviv, Israel, October 23–27, 2022, Proceedings, Part VI*, 677–692, 2022.

[62] Xu, Jun-Peng; Zuo, Chenyu; Zhang, Fang-Lue; Wang, Miao. **Rendering-aware hdr environment map prediction from a single image.** *Proceedings of the AAAI Conference on Artificial Intelligence*, 36, 3, 2857–2865, 2022.

[63] Huang, Gao; Liu, Zhuang; Van Der Maaten, Laurens; Weinberger, Kilian Q. **Densely connected convolutional networks.** *Proceedings of the IEEE conference on computer vision and pattern recognition*, 4700–4708, 2017.

[64] Kuhn, Harold W. **The Hungarian method for the assignment problem.** *Naval research logistics quarterly*, 2, 1-2, 83–97, 1955.

[65] Esser, Patrick; Rombach, Robin; Ommer, Bjorn. **Taming transformers for high-resolution image synthesis.** *Proceedings of the IEEE/CVF conference on computer vision and pattern recognition*, 12873–12883, 2021.

[66] Suvorov, Roman; Logacheva, Elizaveta; Mashikhin, Anton; Remizova, Anastasia; Ashukha, Arsenii; Silvestrov, Aleksei; Kong, Naejin; Goka, Harshith; Park, Kiwoong; Lempitsky, Victor. **Resolution-robust large mask inpainting with fourier convolutions.** *Proceedings of the IEEE/CVF winter conference on applications of computer vision*, 2149–2159, 2022.

[67] Vaswani, Ashish; Shazeer, Noam; Parmar, Niki; Uszkoreit, Jakob; Jones, Llion; Gomez, Aidan N; Kaiser, Łukasz; Polosukhin, Illia. **Attention is all you need.** *Advances in neural information processing systems*, 30, 2017.

[68] Ledig, Christian; Theis, Lucas; Huszár, Ferenc; Caballero, Jose; Cunningham, Andrew; Acosta, Alejandro; Aitken, Andrew; Tejani, Alykhan; Totz, Johannes; Wang, Zehan; others. **Photo-realistic single image super-resolution using a generative adversarial network.** *Proceedings of the IEEE conference on computer vision and pattern recognition*, 4681–4690, 2017.

[69] Mantiuk, Rafał; Daly, Scott; Kerofsky, Louis. **Display adaptive tone mapping.** *ACM SIGGRAPH 2008 papers*, 1–10, 2008.

[70] Loshchilov, I. **Decoupled weight decay regularization.** *arXiv preprint arXiv:1711.05101*, 2017.

[71] Barron, Jonathan T; Malik, Jitendra. **Shape, illumination, and reflectance from shading.** *IEEE transactions on pattern analysis and machine intelligence*, 37, 8, 1670–1687, 2014.

[72] Heusel, Martin; Ramsauer, Hubert; Unterthiner, Thomas; Nessler, Bernhard; Hochreiter, Sepp. **Gans trained by a two time-scale update rule converge to a local nash equilibrium.** *Advances in neural information processing systems*, 30, 2017.

[73] Blender Online Community. **Blender - a 3D modelling and rendering package.** 2024. [http://www.blender.org](http://www.blender.org)

## Supplementary Material

### S1. Detailed Network Architecture

Tab. S1 presents the network architecture configurations for SGNet, ASGNet, IDNet, and HDRNet. Both SGNet and ASGNet utilize DenseNet161 [S1] as the encoder, connected to fully connected layers of varying shapes to output the spherical Gaussian parameters. IDNet employs a five-layer UNet [S2] architecture. Training was conducted under two different aspect ratios, 1:1 for the local view in Stage I, and 2:1 for the panoramic view in Stage III. Specifically, each encoder convolutional block consists of a single convolutional layer, a batch normalization layer, and a ReLU activation function, while the decoder blocks additionally include an upsampling layer. HDRNet also follows a UNet structure. In this network, HDR conditions are processed through two convolutional layers and concatenated at corresponding positions in both the encoder and decoder. The illumination mask, after being processed by a convolutional layer, is element-wise multiplied at the corresponding positions in the decoder. Unlike IDNet, each convolutional block in HDRNet contains two convolutional layers, with downsampling achieved by alternating between max pooling and convolutional strides during encoding.

**Table S1.** Detailed network architecture, k stands for kernel sizes, s stands for convolution stride, h stands for image height and w stands for image width.

| Layer | Params | Input | Output |
| --- | --- | --- | --- |
| SGNet |  |  |  |
| encoder_mask | k=3, s=2 | (3, 256, 256) | (512 ,8, 4) |
| DenseNet161 | default | (3, 256, 256) | (2208 ,8, 4) |
| decoder_1 | k=3, s=1 | (3, 256, 256) | (1024 ,8, 4) |
| decoder_2 | k=3, s=1 | (3, 256, 256) | (1024 ,8, 4) |
| avg_pool | 1 | (3, 256, 256) | (1024, 1, 1) |
| Output\(\_p\) | - | (1024, 1, 1) | (36, 1, 1) |
| Output\(\_\lambda\) | - | (1024, 1, 1) | (12, 1, 1) |
| Output\(\_w\) | - | (1024, 1, 1) | (36, 1, 1) |
| ASGNet |  |  |  |
| DenseNet161 | default | (3, 256, 256) | (2208, 8, 4) |
| decoder_1 | k=3, s=1 | (3, 256, 256) | (1024, 8, 4) |
| decoder_2 | k=3, s=1 | (3, 256, 256) | (1024, 8, 4) |
| avg_pool | 1 | (3, 256, 256) | (1024, 2, 2) |
| Output\(\_\alpha\) | - | (1024, 2, 2) | (128, 1, 1) |
| Output\(\_\lambda\) | - | (1024, 2, 2) | (128, 1, 1) |
| Output\(\_\mu\) | - | (1024, 2, 2) | (128, 1, 1) |
| Output\(\_w\) | - | (1024, 2, 2) | (128, 1, 1) |
| IDNet |  |  |  |
| encoder_1 | k=3, s=2 | (3, h, w) | (64, h//2, w//2) |
| encoder_2 | k=3, s=2 | (64, h//2, w//2) | (128, h//4, w//4) |
| encoder_3 | k=3, s=2 | (128, h//4, w//4) | (256, h//8, w//8) |
| encoder_4 | k=3, s=2 | (256, h//8, w//8) | (512, h//16, w//16) |
| decoder_1 | k=3, s=1 | (512, h//16, w//16) | (512, h//8, w//8) |
| decoder_2 | k=3, s=2 | (512, h//8, w//8) | (256, h//4, w//4) |
| decoder_3 | k=3, s=2 | (256, h//4, w//4) | (128, h//2, w//2) |
| decoder_4 | k=3, s=2 | (128, h//2, w//2) | (64, h, w) |
| Output | k=3, s=1 | (64, h, w) | (1, h, w) |
| HDRNet |  |  |  |
| encoder_sg | k=3, s=2 | (1, h, w) | (256, h//4, w//4) |
| encoder_mask | k=3, s=2 | (1, h, w) | (64, h//2, w//2) |
| encoder_1 | k=3, s=2 | (3, h, w) | (64, h//2, w//2) |
| encoder_2 | k=3, s=2 | (64, h//2, w//2) | (128, h//4, w//4) |
| encoder_3 | k=3, s=2 | (128, h//4, w//4) | (256, h//8, w//8) |
| encoder_4 | k=3, s=2 | (256, h//8, w//8) | (512, h//16, w//16) |
| decoder_1 | k=3, s=1 | (512, h//16, w//16) | (512, h//8, w//8) |
| decoder_2 | k=3, s=1 | (512, h//8, w//8) | (128, h//4, w//4) |
| decoder_3 | k=3, s=2 | (128, h//4, w//4) | (128, h//2, w//2) |
| decoder_4 | k=3, s=2 | (128, h//2, w//2) | (64, h, w) |
| Output | k=3, s=1 | (64, h, w) | (3, h, w) |

### S2. Results in Different Resolution

To further investigate the impact of the original output resolution on the metrics, we trained additional models using datasets with resolutions of 256×128 and 1024×512. We find that resolution has a limited impact on Stage I and Stage III. However, during Stage II, lower resolutions require approximately twice as many training iterations compared to 512×256 to achieve satisfactory results. On the other hand, higher resolutions significantly increase training costs and often lead to the loss of high-frequency details due to limited guidance (128 ASG lobes). The HDR panoramic images and rendered results generated at different original output resolutions are shown in Fig. S1, with the corresponding metric calculations on the test set summarized in Tab. S2. It can be observed that the metrics exhibit minimal variation across the three resolutions. The resolution of 512×256 provided a balanced trade-off. From the results, we also observed that resolution has a lesser impact on lighting applications compared to HDR effects. However, in applications like VR where the panorama serves as an environment map, higher resolution (at least 4K) is necessary to achieve immersion and reduce pixelation. Below 1K resolution, the differences in panoramas are minimal.

**Table S2.** Ablation study evaluation results on different resolutions. $\uparrow$ indicates that higher values are better and $\downarrow$ indicates that lower values are better.

| **Resolutions** | RMSE\(\downarrow\) | si-RMSE\(\downarrow\) | PSNR\(\uparrow\) | SDE\(\downarrow\) |
| --- | --- | --- | --- | --- |
| $256\times128$ | 0.198 | 0.188 | 13.59 | 0.356 |
| **$512\times256$** | 0.182 | **0.178** | **14.21** | 0.351 |
| $1024\times512$ | **0.180** | 0.179 | 14.20 | **0.347** |

![Figure S1: Results for training on datasets of varying resolutions, with the pixel values of image width and height indicated in parentheses.](/content/papers/TVCG2025/figures_supp/resolution.webp)

**Figure S1.** Results for training on datasets of varying resolutions, with the pixel values of image width and height indicated in parentheses.

### S3. Discussion on Pipeline Integrity

In Fig. S2, we present the rendering results of specular objects under varying lighting conditions with roughness levels ranging from 0 to 1. As the roughness increases, the differences in rendering outcomes gradually diminish, with the influence of light sources becoming more pronounced compared to environmental textures. Consequently, for non-smooth objects, particularly reflective spheres, highly detailed environmental textures are not essential. We explore combining the initial stage outputs (HDR lighting and LDR textures) as another output form, as depicted in Fig. S2. Merging SG and ASG-fitted environment maps provides blurred reflection details for rendering specular materials, while using only SG-fitted maps can approximate the GT effect for both smooth and rough spheres.

![Figure S2: Rendering results of specular bunnies with varying surface roughness under environment maps of different texture richness.](/content/papers/TVCG2025/figures_supp/roughness.webp)

**Figure S2.** Rendering results of specular bunnies with varying surface roughness under environment maps of different texture richness.

We explored the combination of the results of Stage I (HDR illumination and LDR texture) as another form output of our method, as illustrated in Fig. S3.
Merging environment maps converted from spherical Gaussian and anisotropic spherical Gaussian can provide blurred reflection details for rendering specular materials.
Fig. S3 shows that for both rough and glossy spheres, results of Stage I achieves satisfactory visual effects.
However, fine textures still hold an advantage when rendering objects with specular materials, as blurred textures of ASGs struggle to accurately reproduce precise tones and brightness. Moreover, the complete stage output performs better in terms of HDR effects, rendering directly with SG results in deviations of shadows.

![Figure S3: The comparison of output results solely using Stage I](/content/papers/TVCG2025/figures_supp/lighting_present.webp "layout:half")

**Figure S3.** The comparison of output results solely using Stage I. The first row represents the Ground Truth, the second row shows the output through our complete pipeline, and the third row is the merged result of Stage I.

### S4. Dataset Inpainting

The original Laval dataset [S3] did not capture the ground, resulting in a large black area at the bottom of the panorama after synthesis. Although this does not significantly affect its use for illumination, it introduces strong biases when used for training image generation models, impacting generalization, aesthetics, and metric calculations.

To fill the bottom part completely, previous methods using this dataset for generation tasks have typically trained on warped panoramas [S4] to hide most of the black area [S5] filled the bottom based on non-zero values, and [S6] directly cropped the panorama. Given the maturity of existing inpainting models and the commonality of ground scenes in most inpainting datasets, we chose to use the inpainting model from Stable Diffusion v2 for completion, as illustrated in Fig. S4.

![Figure S4: The process of bottom-up imputation of missing data in the dataset.](/content/papers/TVCG2025/figures_supp/inpainting.webp "layout:half")

**Figure S4.** The process of bottom-up imputation of missing data in the dataset.

Directly inpainting the equirectangular projection of the panorama yields poor results due to the large missing area and the lack of training data for such models on this type of data. Therefore, we first reproject the original HDR and LDR panoramas from equirectangular to cubemap format, selecting the bottom view. We automatically generate the mask for the HDR part, while only the LDR part requires inpainting in our dataset. We then use the inpainting model to fill the bottom images and manually inspect each result. If the inpainting result is visually satisfactory, we reproject it back to the original equirectangular panorama.

However, some images in the Laval dataset include parts of a tripod, which can affect the inpainting quality. For poor inpainting results, we manually mask the areas to be removed and repeat the inpainting process, reprojecting the results back to the original panorama.

### S5. Inference Time

Without code optimization, we conducted 10 inference runs on a single image using an NVIDIA 3090 GPU. The input resolution was 256×256, and the output resolution was 512×256. The inference time for Stage II depends on the sampling method, we use DDIM sampling with 20 steps. The average inference times for each stage are shown in Tab. S3. Our complete process can be completed within 1 second. For scenarios requiring real-time inference, our Stage I takes only 47ms, and its results can be directly used for rendering non-reflective objects.

**Table S3.** Inference time of each part of each Stage, with Parameter count and Resolution are also reported.

| Stage | Module | Time | Params | Input Resolution | Output Resolution |
| --- | --- | --- | --- | --- | --- |
| StageI | IDNet | 3.16ms | 15.3M | $256\times256$ | $256\times256$ |
| StageI | SGNet | 21.01ms | 38.8M | $256\times256$ | $512\times256$ |
| StageI | ASGNet | 22.81ms | 53.4M | $256\times256$ | $512\times256$ |
| Stage II |  | 805.65ms | 440M | $512\times256$ | $512\times256$ |
| Stage III | IDNet | 6.06ms | 15.3M | $512\times256$ | $512\times256$ |
| Stage III | HDRNet | 16.63ms | 64M | $512\times256$ | $512\times256$ |

### Supplementary References

[S1] Huang, Gao; Liu, Zhuang; Van Der Maaten, Laurens; Weinberger, Kilian Q. **Densely connected convolutional networks.** *Proceedings of the IEEE conference on computer vision and pattern recognition*, 4700–4708, 2017.

[S2] Ronneberger, Olaf; Fischer, Philipp; Brox, Thomas. **U-net: Convolutional networks for biomedical image segmentation.** *International Conference on Medical image computing and computer-assisted intervention*, 234–241, 2015.

[S3] Gardner, Marc-André; Sunkavalli, Kalyan; Yumer, Ersin; Shen, Xiaohui; Gambaretto, Emiliano; Gagné, Christian; Lalonde, Jean-François. **Learning to Predict Indoor Illumination from a Single Image.** *ACM Transactions on graphics (SIGGRAPH Asia)*, 36, 6, 2017.

[S4] Zhan, Fangneng; Zhang, Changgong; Yu, Yingchen; Chang, Yuan; Lu, Shijian; Ma, Feiying; Xie, Xuansong. **EMLight: Lighting Estimation via Spherical Distribution Approximation.** *Proceedings of the AAAI Conference on Artificial Intelligence*, 2021.

[S5] Weber, Henrique; Garon, Mathieu; Lalonde, Jean-François. **Editable indoor lighting estimation.** *Computer Vision–ECCV 2022: 17th European Conference, Tel Aviv, Israel, October 23–27, 2022, Proceedings, Part VI*, 677–692, 2022.

[S6] Chen, Zhaoxi; Wang, Guangcong; Liu, Ziwei. **Text2light: Zero-shot text-driven hdr panorama generation.** *ACM Transactions on Graphics (TOG)*, 41, 6, 1–16, 2022.
