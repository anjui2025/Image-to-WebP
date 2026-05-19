const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const imagesGrid = document.getElementById('imagesGrid');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const imageCount = document.getElementById('imageCount');

const MAX_IMAGES = 50;
const convertedImages = new Map();

uploadArea.addEventListener('click', () => fileInput.click());

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
});

downloadAllBtn.addEventListener('click', downloadAllAsZip);

function handleFiles(files) {
    const currentCount = imagesGrid.children.length;
    const newFiles = Array.from(files).filter(file => file.type.startsWith('image/'));

    if (currentCount + newFiles.length > MAX_IMAGES) {
        alert(`⚠️ 最多只能上傳 ${MAX_IMAGES} 張圖片！\n目前已有 ${currentCount} 張，還能再上傳 ${MAX_IMAGES - currentCount} 張`);
        return;
    }

    newFiles.forEach(file => {
        processImage(file);
    });
}

function processImage(file) {
    const reader = new FileReader();

    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            const imageItem = createImageItem(file, img);
            imagesGrid.appendChild(imageItem);
            convertToWebP(img, file, imageItem);
        };
        img.src = e.target.result;
    };

    reader.readAsDataURL(file);
}

function createImageItem(file, img) {
    const div = document.createElement('div');
    div.className = 'image-item';
    div.innerHTML = `
        <img src="${img.src}" class="image-preview">
        <div class="image-info">
            <div class="image-name">${file.name}</div>
            <div class="status">轉換中...</div>
            <div class="progress-bar">
                <div class="progress-fill"></div>
            </div>
            <button class="download-btn">⬇️ 下載 WebP</button>
        </div>
    `;
    return div;
}

function convertToWebP(img, file, imageItem) {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const statusEl = imageItem.querySelector('.status');
    const progressFill = imageItem.querySelector('.progress-fill');
    const downloadBtn = imageItem.querySelector('.download-btn');

    canvas.toBlob(
        (blob) => {
            const url = URL.createObjectURL(blob);
            const fileNameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.'));
            const newFileName = `${fileNameWithoutExt}.webp`;

            convertedImages.set(newFileName, { blob, url });
            updateImageCount();

            statusEl.textContent = `✓ 已轉換 (${formatFileSize(blob.size)})`;
            statusEl.classList.add('success');
            progressFill.style.width = '100%';

            downloadBtn.textContent = `⬇️ 下載 ${newFileName}`;
            downloadBtn.classList.add('show');

            downloadBtn.addEventListener('click', () => {
                downloadFile(url, newFileName);
            });
        },
        'image/webp',
        0.85
    );
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function downloadFile(url, fileName) {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function updateImageCount() {
    const total = imagesGrid.children.length;
    const converted = convertedImages.size;

    if (total === 0) {
        imageCount.textContent = '';
        downloadAllBtn.style.display = 'none';
        return;
    }

    imageCount.textContent = `${converted}/${total} 已轉換`;

    if (total > 0 && converted === total) {
        downloadAllBtn.style.display = 'block';
        downloadAllBtn.disabled = false;
    } else {
        downloadAllBtn.style.display = 'none';
    }
}

async function downloadAllAsZip() {
    if (convertedImages.size === 0) {
        alert('沒有已轉換的圖片');
        return;
    }

    downloadAllBtn.disabled = true;
    downloadAllBtn.textContent = '⏳ 正在打包...';

    try {
        const zip = new JSZip();

        for (const [fileName, { blob }] of convertedImages.entries()) {
            zip.file(fileName, blob);
        }

        const content = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(content);
        downloadFile(url, `webp_images_${new Date().getTime()}.zip`);
    } catch (error) {
        alert('打包失敗: ' + error.message);
    } finally {
        downloadAllBtn.disabled = convertedImages.size === 0;
        downloadAllBtn.textContent = '⬇️ 下載全部 (ZIP)';
    }
}
