import showMessage from "./message.js";

class Model {
    constructor(config) {
        let { cdnPath, switchType } = config;
        this.cdnPath = cdnPath;
        this.isOrderSwitch = switchType === 'order'
    }

    /**
     * 加载模型列表
     * @returns {Promise<void>}
     */
    async loadModelList() {
        const response = await fetch(`${this.cdnPath}model_list.json`);
        this.modelList = await response.json();
    }

    /**
     * 加载模型
     * @param modelId 模型id
     * @param modelTexturesId 模型皮肤id
     * @param message 消息
     * @returns {Promise<void>}
     */
    async loadModel(modelId, modelTexturesId, message) {
        if (!this.modelList) await this.loadModelList();
        if (!this.modelList.models[modelId]?.[modelTexturesId]) {
            modelId = modelTexturesId = 0;
        }
        const target = this.modelList.models[modelId][modelTexturesId];
        localStorage.setItem("modelId", modelId);
        localStorage.setItem("modelTexturesId", modelTexturesId);
        localStorage.setItem("widgetModelName", target);
        if (message) showMessage(message, 4000, 10);
        window.live2d.loadModel(`${this.cdnPath}`+ 'model/' + target + '/')
    }

    /**
     * 切换皮肤（同一组模型）
     * @returns {Promise<void>}
     */
    async switchTextures() {
        const modelId = localStorage.getItem("modelId");
        let modelTexturesId = parseInt(localStorage.getItem("modelTexturesId"));
        if (!this.modelList) await this.loadModelList();
        const textureLength = this.modelList.models[modelId].length;
        if (textureLength < 2) return;
        if (this.isOrderSwitch) {
            modelTexturesId = (modelTexturesId + 1) % textureLength;
        } else {
            let randomTexturesId;
            do {
                randomTexturesId = Math.floor(Math.random() * textureLength);
            } while (randomTexturesId === modelTexturesId)
            modelTexturesId = randomTexturesId
        }
        // 加载模型
        this.loadModel(modelId, modelTexturesId, this.modelList.messages[modelId][modelTexturesId])
    }

    /**
     * 切换模型
     * @returns {Promise<void>}
     */
    async switchModel() {
        let modelId = localStorage.getItem("modelId");
        if (!this.modelList) await this.loadModelList();
        const index = (++modelId >= this.modelList.models.length) ? 0 : modelId;
        this.loadModel(index, 0, this.modelList.messages[index]);
    }
}

export default Model;
