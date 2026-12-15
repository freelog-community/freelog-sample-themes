<!-- 阅读页 -->

<template>
  <div
    class="reader-wrapper"
    :class="{ 'in-mobile': inMobile, 'pc-wrapper': !inMobile }"
    v-if="articleData"
  >
    <div
      class="reader-weigui"
      :class="{ 'in-mobile': inMobile, 'in-pc': !inMobile }"
      v-if="
        articleData?.articleInfo?.status === 2 ||
        articleData.onlineStatus === 0 ||
        authLinkAbnormal ||
        formatError
      "
    >
      <div class="detail-weigui-container">
        <div class="content">
          <span class="freelog fl-icon-a-yichang_wendangbokexiaoshuoziyuan weigui-icon"></span>
          <span class="txt">{{ errorMsg }}</span>
        </div>
      </div>

      <div class="pre-next-recommend" :class="{ 'in-mobile': inMobile, 'in-pc': !inMobile }">
        <template v-if="!inMobile">
          <!-- 所属专栏 -->
          <div class="column-label-title" v-if="articleData?.articleInfo?.articleType === 3">
            <span class="column-label">所属专栏</span>
            <span
              class="column-title"
              @click="switchPage('/column-detail', { id: articleData?.exhibitId })"
              >{{ articleData?.exhibitTitle }}</span
            >
          </div>

          <!-- 上一篇 | 下一篇 -->
          <div class="prev-next-box" v-if="showChapterNav">
            <!-- 上一篇 -->
            <div
              class="prev-card"
              :class="{ disabled: !prevArticle }"
              @click="prevArticle && switchToArticle(prevArticle.itemId)"
            >
              <div class="card-header">
                <span class="card-icon left">
                  <i class="freelog fl-icon-fangxiang"></i>
                </span>
                <span class="card-label left">上一篇</span>
              </div>
              <div class="card-title left">{{ prevArticle?.itemTitle || "当前为第一篇" }}</div>
            </div>
            <!-- 下一篇 -->
            <div
              class="next-card"
              :class="{ disabled: !nextArticle }"
              @click="nextArticle && switchToArticle(nextArticle.itemId)"
            >
              <div class="card-header">
                <span class="card-label">下一篇</span>
                <span class="card-icon">
                  <i class="freelog fl-icon-fangxiang"></i>
                </span>
              </div>
              <div class="card-title">{{ nextArticle?.itemTitle || "当前为最后一篇" }}</div>
            </div>
          </div>

          <div class="recommend" :class="{ 'pc-recommend': !inMobile }" v-if="recommendList.length">
            <div class="recommend-divider" v-if="!inMobile"></div>
            <div class="recommend-header">
              <div class="recommend-title">相关推荐</div>
              <span class="recommend-more" @click="switchPage('/')">查看全部</span>
            </div>
            <div class="article-list" :class="{ 'in-mobile': inMobile, 'in-pc': !inMobile }">
              <my-article-v2 :data="item" v-for="item in recommendList" :key="item.exhibitId" />
            </div>
          </div>
        </template>

        <template v-else>
          <div class="mobile-recommend" v-if="recommendList.length">
            <div class="recommend-title">推荐</div>
            <div class="article-list">
              <my-article-v2 :data="item" v-for="item in recommendList" :key="item.exhibitId" />
            </div></div
        ></template>
      </div>
    </div>
    <div v-else>
      <!-- mobile -->
      <div class="mobile-reader-body" v-if="inMobile">
        <div class="article-info">
          <div class="article-info-header" v-if="!contentLoading">
            <div class="article-cover">
              <img :src="articleData?.coverImages?.[0]" alt="" />
            </div>
            <div class="article-title">{{ articleData?.exhibitTitle }}</div>
            <div class="other-info">
              <div class="info-left">
                <div class="info">
                  {{ formatDate(articleData?.articleInfo?.versions?.[0]?.createDate) }}
                </div>
              </div>
              <div class="share-btn" @click="share()">
                <span class="share-btn-text"><i class="freelog fl-icon-fenxiang"></i>分享</span>
              </div>
              <input id="href" class="hidden-input" :value="href" readOnly />
            </div>
            <div class="tags" v-if="articleData?.tags?.length">
              <tags :tags="articleData?.tags" />
            </div>
          </div>
          <div class="article-info-body">
            <div class="article-content">
              <my-loader v-if="contentLoading" />

              <template v-else>
                <div id="markdown" v-if="articleData?.defaulterIdentityType === 0"></div>
                <template v-else-if="articleData?.defaulterIdentityType">
                  <div class="auth-box" v-if="articleData?.defaulterIdentityType !== 4">
                    <img class="auth-link-abnormal" src="../assets/images/auth-link-abnormal.png" />
                    <div class="auth-link-tip">授权链异常，无法查看</div>
                    <div class="home-btn" @click="switchPage('/home')">进入首页</div>
                  </div>

                  <div
                    class="lock-box"
                    v-else-if="
                      articleData?.defaulterIdentityType === 4 || userData.isLogin === false
                    "
                  >
                    <img class="lock" src="../assets/images/lock.png" />
                    <div class="lock-tip">展品未开放授权，继续浏览请签约并获取授权</div>
                    <div class="get-btn" @click="getAuth()">获取授权</div>
                  </div>
                </template>
              </template>
            </div>
          </div>
        </div>

        <div class="article-divider" v-if="recommendList.length">
          <div></div>
        </div>

        <div class="recommend" v-if="recommendList.length">
          <div class="recommend-title">推荐</div>
          <div class="article-list">
            <my-article-v2 :data="item" v-for="item in recommendList" :key="item.exhibitId" />
          </div>
        </div>
      </div>

      <!-- PC -->
      <div class="reader-body" v-if="!inMobile">
        <div class="article-cover">
          <img :src="articleData?.coverImages?.[0]" alt="" />
        </div>
        <div class="article-card">
          <div class="title-share">
            <div class="article-title">
              {{
                articleData?.articleInfo?.articleType === 3
                  ? articleData?.collectionInfo?.itemTitle
                  : articleData?.exhibitTitle
              }}
            </div>
            <div
              class="share-btn"
              @mouseenter.stop="setShareWidgetShow(true)"
              @mouseleave.stop="setShareWidgetShow(false)"
            >
              <span class="share-btn-text" :class="{ active: shareShow }">
                <i class="freelog fl-icon-icon_fenxiang1"></i>分享
              </span>

              <div id="share" class="share-wrapper" />
            </div>
          </div>
          <div class="other-info">
            <div class="author-avatar">
              <img
                :src="`https://image.freelog.cn/avatar/${
                  articleData.articleInfo.articleOwnerId || articleData.userId
                }`"
                alt="头像"
              />
            </div>
            <div class="divider"></div>

            <span class="author-name">
              {{ articleData.articleInfo.articleOwnerName }}
            </span>

            <div class="divider" v-if="articleData.articleInfo.articleOwnerName"></div>

            <span class="date">
              {{
                articleData?.articleInfo?.articleType === 3
                  ? formatDate(articleData?.collectionInfo?.articleInfo?.firstVersionReleaseDate)
                  : formatDate(articleData?.articleInfo?.versions?.[0]?.createDate) ||
                    formatDate(articleData?.articleInfo?.firstVersionReleaseDate) ||
                    formatDate(articleData?.createDate)
              }}
            </span>

            <!-- 所属专栏 -->
            <div class="divider" v-if="articleData?.articleInfo?.articleType === 3"></div>
            <div class="column-label-title" v-if="articleData?.articleInfo?.articleType === 3">
              <span class="column-label">所属专栏</span>
              <span
                class="column-title"
                :title="articleData?.exhibitTitle"
                @click="switchPage('/column-detail', { id: articleData?.exhibitId })"
                >{{ articleData?.exhibitTitle }}</span
              >
            </div>
          </div>
          <div class="tags" v-if="articleData?.tags?.length">
            <tags :tags="articleData?.tags" />
          </div>
          <div class="article-content">
            <my-loader v-if="contentLoading" />

            <template v-else>
              <div class="markdown-area" v-if="articleData?.defaulterIdentityType === 0">
                <div
                  class="markdown-wrapper"
                  ref="markdownWrapperRef"
                  :class="{ withoutCategory: directoryList.length === 0 }"
                >
                  <div class="divider"></div>
                  <div id="markdown"></div>
                </div>

                <div class="category-wrapper" v-if="directoryList.length">
                  <div class="divider"></div>
                  <div class="data">
                    <div class="title-directory-box">
                      <div class="title-directory">
                        <div
                          class="directory-item"
                          :class="{
                            active:
                              currentTitle === item.innerText.trim() && index === currentIndex,
                            second: item.nodeName === 'H2',
                            third: item.nodeName === 'H3'
                          }"
                          :title="item.innerText.trim()"
                          v-for="(item, index) in directoryList"
                          :key="item.id"
                          @click="jumpToTitle(item.innerText, index)"
                        >
                          <span>{{ item.innerText.trim() }}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <template v-else-if="articleData?.defaulterIdentityType">
                <div class="auth-box" v-if="articleData?.defaulterIdentityType !== 4">
                  <img class="auth-link-abnormal" src="../assets/images/auth-link-abnormal.png" />
                  <div class="auth-link-tip">授权链异常，无法查看</div>
                  <div class="home-btn" @click="switchPage('/home')">进入首页</div>
                </div>

                <div
                  class="lock-box"
                  v-else-if="articleData?.defaulterIdentityType === 4 || userData.isLogin === false"
                >
                  <img class="lock" src="../assets/images/lock.png" />
                  <div class="lock-tip">展品未开放授权，继续浏览请签约并获取授权</div>
                  <div class="get-btn" @click="getAuth()">获取授权</div>
                </div>
              </template>
            </template>
          </div>

          <!-- 所属专栏 -->
          <div class="column-label-title" v-if="articleData?.articleInfo?.articleType === 3">
            <span class="column-label">所属专栏</span>
            <span
              class="column-title"
              @click="switchPage('/column-detail', { id: articleData?.exhibitId })"
              >{{ articleData?.exhibitTitle }}</span
            >
          </div>

          <!-- 上一篇 | 下一篇 -->
          <div class="prev-next-box" v-if="showChapterNav">
            <!-- 上一篇 -->
            <div
              class="prev-card"
              :class="{ disabled: !prevArticle }"
              @click="prevArticle && switchToArticle(prevArticle.itemId)"
            >
              <div class="card-header">
                <span class="card-icon left">
                  <i class="freelog fl-icon-fangxiang"></i>
                </span>
                <span class="card-label left">上一篇</span>
              </div>
              <div class="card-title left">{{ prevArticle?.itemTitle || "当前为第一篇" }}</div>
            </div>
            <!-- 下一篇 -->
            <div
              class="next-card"
              :class="{ disabled: !nextArticle }"
              @click="nextArticle && switchToArticle(nextArticle.itemId)"
            >
              <div class="card-header">
                <span class="card-label">下一篇</span>
                <span class="card-icon">
                  <i class="freelog fl-icon-fangxiang"></i>
                </span>
              </div>
              <div class="card-title">{{ nextArticle?.itemTitle || "当前为最后一篇" }}</div>
            </div>
          </div>
        </div>

        <div class="recommend pc-recommend" v-if="recommendList.length">
          <div class="recommend-divider"></div>
          <div class="recommend-header">
            <div class="recommend-title">相关推荐</div>
            <span class="recommend-more" @click="switchPage('/')">查看全部</span>
          </div>
          <div class="article-list">
            <my-article-v2 :data="item" v-for="item in recommendList" :key="item.exhibitId" />
          </div>
        </div>
      </div>

      <div
        class="reader-fixed-btns"
        v-if="!inMobile && !contentLoading && articleData?.defaulterIdentityType === 0"
        :style="backTopPositionStyle"
      >
        <back-top>
          <div class="back-top-btn">
            <i class="freelog fl-icon-huidaodingbu"></i>
          </div>
        </back-top>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import {
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  toRefs,
  watch,
  computed
} from "vue";
import { useGetList, useMyRouter, useMyScroll } from "../utils/hooks";
import { ExhibitItem } from "@/api/interface";
import { formatDate, relativeTime } from "@/utils/common";
import { updateWxConfig } from "@/utils/update-wx-share";
import { useStore } from "vuex";
import { showToast } from "@/utils/common";
import { WidgetController, freelogApp } from "freelog-runtime";

export default {
  name: "reader",

  components: {
    tags: defineAsyncComponent(() => import("../components/tags.vue")),
    "my-article-v2": defineAsyncComponent(() => import("../components/article-v2.vue")),
    "my-loader": defineAsyncComponent(() => import("../components/loader.vue")),
    "back-top": defineAsyncComponent(() => import("../components/back-top.vue"))
  },

  setup() {
    const store = useStore();
    const { query, switchPage, getCurrentPath } = useMyRouter();
    const datasOfGetList = useGetList();
    const { scrollTo } = useMyScroll();
    console.log("query", query.value);

    const markdownWrapperRef = ref<HTMLElement | null>(null);
    const backTopLeft = ref<number | null>(null);
    const BACK_TOP_GAP_ABOVE_FOOTER = 30;
    const BACK_TOP_GAP_FROM_TEXT_RIGHT = 30;
    let markdownResizeObserver: { disconnect(): void } | null = null;

    const backTopPositionStyle = computed(() => {
      if (backTopLeft.value == null) {
        return { visibility: "hidden" as const };
      }
      return {
        left: `${backTopLeft.value}px`,
        bottom: `${BACK_TOP_GAP_ABOVE_FOOTER}px`,
        visibility: "visible" as const
      };
    });

    const updateBackTopPosition = () => {
      if (store.state.inMobile || !markdownWrapperRef.value) {
        backTopLeft.value = null;
        return;
      }
      const rect = markdownWrapperRef.value.getBoundingClientRect();
      backTopLeft.value = rect.right + BACK_TOP_GAP_FROM_TEXT_RIGHT;
    };

    const data = reactive({
      contentLoading: false,
      articleData: null as ExhibitItem | null,
      contentInfo: null as { content: string; exhibitInfo: ExhibitItem } | null,
      recommendList: [] as ExhibitItem[],
      collectionList: [] as any, // 合集列表
      shareShow: false,
      href: "",
      shareWidget: null as WidgetController | null,
      markdownWidget: null as WidgetController | null,
      timeId: 0,
      directoryList: [] as Array<any>,
      currentTitle: null as any,
      currentIndex: -1,
      formatError: false
    });

    const authLinkAbnormal = computed(() => {
      return ![0, 4].includes(data.articleData?.defaulterIdentityType as any);
    });

    const inMobile = computed(() => {
      return store.state.inMobile;
    });

    const userData = computed(() => {
      return store.state.userData;
    });

    const errorMsg = computed(() => {
      if (
        data.articleData?.articleInfo?.articleType === 3
          ? data.articleData?.collectionInfo?.articleInfo?.status === 2
          : data.articleData?.articleInfo?.status === 2
      ) {
        return "此作品因违规无法访问";
      }
      if (data.articleData?.onlineStatus === 0) {
        return "作品已下架，无法访问";
      }
      if (authLinkAbnormal.value) {
        return "作品异常，无法访问";
      }
      if (data.formatError) {
        return "此作品格式暂不支持访问";
      }
      return "无法访问";
    });

    const methods = {
      /** 移动端分享 */
      share() {
        const input: any = document.getElementById("href");
        input.select();
        document.execCommand("Copy");
        showToast("链接复制成功～");
        (freelogApp as any).pushMessage4Task({
          taskConfigCode: "TS000077",
          meta: { presentableId: data.articleData?.exhibitId }
        });
        (freelogApp as any).pushMessage4Task({
          taskConfigCode: "T0004004",
          meta: { presentableId: data.articleData?.exhibitId }
        });
      },

      /** 获取授权 */
      async getAuth() {
        const { id } = query.value;
        const authResult = await freelogApp.addAuth(id, { immediate: true });
        const { status } = authResult;
        if (status === 0) {
          getData();
          refreshAuth();
        }
      },

      /** 控制分享弹窗显示 */
      setShareWidgetShow(value: boolean) {
        data.shareWidget?.setData({ show: value });
      },

      /** 跳到标题位置 */
      jumpToTitle(title: string, index: number) {
        const appEl = document.getElementById("app");
        appEl?.removeEventListener("scroll", methods.handleScroll);
        data.currentTitle = title;
        data.currentIndex = index;
        const el: any = data.directoryList[index];
        if (!el) return;

        scrollTo(el.offsetTop + 85);
        setTimeout(() => {
          appEl?.addEventListener("scroll", methods.handleScroll);
        }, 1000);
      },

      /** 处理滚动 */
      handleScroll(e: any) {
        let target = null;
        for (let index = 0; index < data.directoryList.length; index++) {
          const element = data.directoryList[index];
          if (e.target.scrollTop + e.target.clientHeight >= element.offsetTop) {
            data.currentIndex = index;
            target = element;
          }
        }
        if (target) {
          data.currentTitle = target.innerText;
        }
      },

      /** 切换到指定文章 */
      switchToArticle(itemId: string) {
        data.formatError = false;

        const { id } = query.value;
        switchPage("/reader", { id, itemId });
      }
    };

    // 获取单品详细信息
    const getCollectionInfo = async () => {
      const { id, itemId } = query.value;

      const [subInfo, subList] = await Promise.all([
        (freelogApp as any).getCollectionSubById(id, { itemId }),
        (freelogApp as any).getCollectionSubListByPage(id, {
          skip: 0,
          limit: 1000
        })
      ]);

      data.articleData = {
        ...data.articleData,
        collectionInfo: subInfo.data.data
      } as any;

      data.collectionList = subList.data.data;

      // 更新微信分享
      const {
        itemTitle,
        articleInfo: { intro, coverImages }
      } = subInfo.data.data;
      const config = {
        exhibitIntro: intro,
        coverImages,
        exhibitTitle: itemTitle
      };
      updateWxConfig(config);
    };

    /** 获取文章信息与内容 */
    const getData = async () => {
      scrollTo(0, "auto");

      data.contentLoading = true;
      const { id, itemId } = query.value;

      const [exhibitInfo] = await Promise.all([
        freelogApp.getExhibitById(id, { isLoadVersionProperty: 1 })
      ]);

      const { articleType } = exhibitInfo.data.data.articleInfo;
      if (articleType === 1) {
        // 更新微信分享
        updateWxConfig(exhibitInfo.data.data as any);
      }

      const statusInfo = itemId
        ? await (freelogApp as any).getCollectionSubAuthStatus(id, { itemIds: itemId })
        : await freelogApp.getExhibitAuthStatus(id);

      const { defaulterIdentityType } = statusInfo.data.data[0];
      data.articleData = {
        ...exhibitInfo.data.data,
        defaulterIdentityType
      } as any;

      if (itemId) {
        await getCollectionInfo();
      }

      // 如果不是阅读类
      if (
        !(
          (exhibitInfo?.data?.data?.versionInfo?.exhibitProperty?.mime as string) ||
          (data.articleData?.collectionInfo?.articleInfo?.articleProperty?.mime as string)
        )?.includes("text/")
      ) {
        data.formatError = true;
      }

      data.href = freelogApp.getCurrentUrl();
      nextTick(() => {
        mountShareWidget();
      });

      if (defaulterIdentityType === 0) {
        // 已签约并且授权链无异常
        const info: any = itemId
          ? await (freelogApp as any).getCollectionSubFileStream(id, { itemId })
          : await freelogApp.getExhibitFileStream(id);

        if (!info) {
          data.contentLoading = false;
          return;
        }

        data.contentInfo = {
          content: info.data,
          exhibitInfo: itemId ? (data?.articleData as any) : (exhibitInfo.data.data as any)
        };
      } else if (defaulterIdentityType === 4) {
        // 标的物未签约，自动弹出授权弹窗
        methods.getAuth();
      }

      data.contentLoading = false;
      nextTick(() => {
        mountMarkdownWidget();
      });

      getRecommendList();
    };

    /** 刷新授权状态 */
    const refreshAuth = () => {
      const { authIds } = store.state;
      authIds.push(data.articleData?.exhibitId);
      store.commit("setData", { key: "authIds", value: authIds });
    };

    /** 加载分享插件 */
    const mountShareWidget = async () => {
      if (store.state.inMobile) return;

      const container = document.getElementById("share");
      if (!container) return;

      if (data.shareWidget) await data.shareWidget.unmount();

      const subDeps = await freelogApp.getSelfDepForTheme();
      console.log("subDeps", subDeps);

      const widgetData = subDeps.find(item => item.articleName === "ZhuC/Freelog插件-展品分享");
      if (!widgetData) return;

      const { articleId, parentNid, nid } = widgetData;
      const topExhibitId = freelogApp.getTopExhibitId();

      const params = {
        articleId,
        parentNid,
        nid,
        topExhibitId,
        container,
        renderWidgetOptions: {
          data: {
            exhibit: { ...data.articleData, itemId: query.value.itemId },
            type: "博客",
            routerType: "content"
          }
        }
        // widget_entry: "https://localhost:8201"
      };

      data.shareWidget = await freelogApp.mountArticleWidget(params);
    };

    /** 加载 markdown 插件 */
    const mountMarkdownWidget = async () => {
      const container = document.getElementById("markdown");
      if (!container) return;

      const subDeps = await freelogApp.getSelfDepForTheme();
      const widgetData = subDeps.find(item => item.articleName === "ZhuC/Freelog插件-markdown解析");
      if (!widgetData) return;

      const { articleId, parentNid, nid } = widgetData;
      const topExhibitId = freelogApp.getTopExhibitId();

      const params = {
        articleId,
        parentNid,
        nid,
        topExhibitId,
        container,
        renderWidgetOptions: {
          data: {
            exhibitInfo: data.contentInfo?.exhibitInfo,
            content: data.contentInfo?.content,
            fontSize: 16
          }
        }
        // widget_entry: "https://localhost:8202"
      };
      data.markdownWidget = await freelogApp.mountArticleWidget(params);
      document.getElementById("app")?.addEventListener("scroll", methods.handleScroll);
      data.timeId = setInterval(() => {
        const articleDoms =
          document.querySelector("#markdown-widget-app")?.children[0] &&
          document.querySelector("#markdown-widget-app")?.children[0]?.children;
        if (articleDoms) {
          clearInterval(data.timeId);
          const doms = Array.from(articleDoms);
          data.directoryList = doms.filter((item: any) =>
            ["H1", "H2", "H3"].includes(item.nodeName)
          );
        }
      }, 1500);
    };

    // 获取推荐列表
    const getRecommendList = async () => {
      const { id } = query.value;

      const res = await (freelogApp as any).getExhibitRecommend(id, {
        recommendNorm: "sameAuthorAndType,sameTagAndType,sameType,latestCreate",
        size: 10
      });
      const { data: recommendData } = res.data;

      if (recommendData.length) {
        const ids = recommendData.map((item: any) => item.exhibitId).join();
        const statusInfo = await freelogApp.getExhibitAuthStatus(ids);

        for (const item of recommendData as ExhibitItem[]) {
          const index = statusInfo.data.data.findIndex(
            (resultItem: { exhibitId: string }) => resultItem.exhibitId === item.exhibitId
          );

          if (index !== -1) {
            item.defaulterIdentityType = statusInfo.data.data[index].defaulterIdentityType;
          }
        }
      }

      // 当合集下的单曲详情页推荐接口中含有合集的时候，要一个一个展开
      const isCollection = recommendData.some((item: any) =>
        [2, 3].includes(item.articleInfo.articleType)
      );
      if (isCollection) {
        const tempRecommendData: any[] = [];

        for (const item of recommendData) {
          if (![0, 4].includes(item.defaulterIdentityType)) continue;

          const subList = await freelogApp.getCollectionSubListByPage(item.exhibitId, {
            sortType: -1,
            skip: 0,
            limit: 1_000,
            isShowDetailInfo: 1
          });

          const dataList = subList?.data?.data?.dataList ?? [];

          if (dataList.length !== 0) {
            const ids = dataList.map((item: any) => item.itemId).join();
            const statusInfo = await freelogApp.getCollectionSubAuthStatus(item.exhibitId, {
              itemIds: ids
            });

            if (statusInfo.data.data) {
              dataList.forEach((subItem: any) => {
                const index = statusInfo.data.data.findIndex(
                  resultItem => resultItem.itemId === subItem.itemId
                );
                if (index !== -1) {
                  subItem.defaulterIdentityType = statusInfo.data.data[index].defaulterIdentityType;
                }

                subItem.coverImages = item.coverImages;
                subItem.exhibitTitle = subItem.itemTitle;
                subItem.exhibitId = item.exhibitId;
              });
            }
          }

          tempRecommendData.push(...dataList);
        }

        data.recommendList = tempRecommendData
          .filter(i => [0, 4].includes(i.defaulterIdentityType))
          .slice(0, 6);
      } else {
        data.recommendList = recommendData
          .filter((i: any) => [0, 4].includes(i.defaulterIdentityType))
          .slice(0, 6);
      }
    };

    /** 合集（articleType 2）与节点专栏（articleType 3）都按目录提供上下篇 */
    const showChapterNav = computed(() => {
      return [2, 3].includes(data.articleData?.articleInfo?.articleType as number);
    });

    const prevArticle = computed(() => {
      const { itemId } = query.value;
      if (!data.collectionList?.dataList?.length) return null;

      // 找到当前文章
      const currentArticle = data.collectionList.dataList.find(
        (item: any) => item.itemId === itemId
      );
      if (!currentArticle) return null;

      // 根据sortId找上一篇
      return data.collectionList.dataList.find(
        (item: any) => item.sortId === currentArticle.sortId - 1
      );
    });

    const nextArticle = computed(() => {
      const { itemId } = query.value;
      if (!data.collectionList?.dataList?.length) return null;

      // 找到当前文章
      const currentArticle = data.collectionList.dataList.find(
        (item: any) => item.itemId === itemId
      );
      if (!currentArticle) return null;

      // 根据sortId找下一篇
      return data.collectionList.dataList.find(
        (item: any) => item.sortId === currentArticle.sortId + 1
      );
    });

    watch(
      () => query.value,
      () => {
        const path = getCurrentPath();
        if (!path.startsWith("/reader")) return;

        data.articleData = null;
        data.contentInfo = null;
        data.recommendList = [];
        getData();
      }
    );

    watch(
      () => [data.contentLoading, data.directoryList.length] as const,
      () => {
        nextTick(() => updateBackTopPosition());
      }
    );

    watch(markdownWrapperRef, el => {
      markdownResizeObserver?.disconnect();
      markdownResizeObserver = null;
      if (el && (window as any).ResizeObserver) {
        const observer = new (window as any).ResizeObserver(() => updateBackTopPosition());
        observer.observe(el);
        markdownResizeObserver = observer;
        nextTick(() => updateBackTopPosition());
      }
    });

    onMounted(() => {
      window.addEventListener("resize", updateBackTopPosition);
      document.getElementById("app")?.addEventListener("scroll", updateBackTopPosition, {
        passive: true
      });
      nextTick(() => updateBackTopPosition());
    });

    onBeforeUnmount(async () => {
      markdownResizeObserver?.disconnect();
      window.removeEventListener("resize", updateBackTopPosition);
      document.getElementById("app")?.removeEventListener("scroll", updateBackTopPosition);
      await data.shareWidget?.unmount();
      await data.markdownWidget?.unmount();
      document.getElementById("app")?.removeEventListener("scroll", methods.handleScroll);
    });

    getData();

    return {
      switchPage,
      formatDate,
      ...datasOfGetList,
      ...toRefs(data),
      ...methods,
      relativeTime,
      authLinkAbnormal,
      inMobile,
      userData,
      errorMsg,
      prevArticle,
      nextArticle,
      showChapterNav,
      markdownWrapperRef,
      backTopPositionStyle
    };
  }
};
</script>

<style lang="scss" scoped>
.reader-wrapper {
  &.pc-wrapper {
    padding-top: 20px;
    margin: 0 auto;
    width: 90%;
    min-width: 965px;
    max-width: 1600px;
  }

  &.in-mobile {
  }

  &.isIOS {
  }

  // mobile
  .mobile-reader-body {
    width: 100%;

    .article-divider {
      padding: 14px 20px 0px;
      div {
        height: 1px;
        background-color: rgba(0, 0, 0, 0.08);
      }
    }

    .article-info {
      width: 100%;
      background: #ffffff;
      box-sizing: border-box;

      .article-info-header {
        padding: 20px 20px 30px;
        background-color: #f7f7f7;
      }

      .article-info-body {
        padding: 0px 20px;
      }

      .article-cover {
        width: 100%;
        margin-bottom: 30px;
        img {
          width: 100%;
          aspect-ratio: 100 / 68;
          border-radius: 5px;
        }
      }

      .article-title {
        font-size: 20px;
        font-weight: 600;
        color: #222222;
        line-height: 28px;
        overflow-wrap: anywhere;
        word-break: break-all;
      }

      .other-info {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 8px;

        .info-left {
          display: flex;
          align-items: center;

          .info {
            font-size: 12px;
            line-height: 18px;
            color: #999999;
          }

          .divider {
            width: 1px;
            height: 14px;
            background: rgba(0, 0, 0, 0.15);
            margin: 0 10px;
          }
        }

        .share-btn {
          position: relative;
          display: flex;
          align-items: center;
          margin-left: 20px;

          .share-btn-text {
            font-size: 12px;
            line-height: 18px;
            color: #999999;

            &:active {
              color: #666666;
            }

            .fl-icon-fenxiang {
              font-size: 14px;
              margin-right: 5px;
            }
          }
        }

        .hidden-input {
          position: absolute;
          z-index: -1;
          left: -9999px;
        }
      }

      .tags {
        margin-top: 12px;
        overflow: hidden;
      }

      .article-content {
        font-size: 18px;
        color: #222222;
        line-height: 32px;
        padding-top: 30px;

        .auth-box {
          width: 100%;
          padding: 110px 0;
          display: flex;
          flex-direction: column;
          align-items: center;

          .auth-link-abnormal {
            width: 72px;
            height: 72px;
          }

          .auth-link-tip {
            font-size: 16px;
            color: #222222;
            line-height: 22px;
            margin-top: 30px;
          }

          .home-btn {
            padding: 9px 20px;
            border-radius: 4px;
            font-size: 14px;
            line-height: 20px;
            background-color: #f2f2f2;
            color: #666;
            margin-top: 30px;
            cursor: pointer;

            &:hover {
              opacity: 0.8;
            }

            &:active {
              opacity: 0.6;
            }
          }
        }

        .lock-box {
          width: 100%;
          padding: 110px 0;
          display: flex;
          flex-direction: column;
          align-items: center;

          .lock {
            width: 48px;
            height: 48px;
          }

          .lock-tip {
            font-size: 16px;
            color: #999999;
            line-height: 22px;
            margin-top: 30px;
          }

          .get-btn {
            padding: 9px 20px;
            border-radius: 4px;
            font-size: 14px;
            line-height: 20px;
            font-weight: bold;
            background-color: #2784ff;
            color: #fff;
            margin-top: 30px;
            cursor: pointer;

            &:hover {
              background-color: #529dff;
            }

            &:active {
              background-color: #2376e5;
            }
          }
        }
      }
    }

    .recommend {
      width: 100%;
      padding: 30px 20px;
      box-sizing: border-box;
      background-color: #fff;

      .recommend-title {
        font-size: 16px;
        font-weight: 400;
        color: #222222;
        line-height: 22px;
        margin-bottom: 30px;
      }

      .article-list {
        margin-top: 5px;
        .article-wrapper-v2 {
          margin-bottom: 30px;
        }
        .article-wrapper-v2:last-child {
          border-bottom: none;
          margin-bottom: 0px;
        }
      }
    }
  }

  // PC
  .reader-body {
    width: 1080px;
    max-width: 100%;
    margin: 0 auto;
    min-width: 0;

    .article-cover {
      width: 1080px;
      height: 730px;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: 10px;
      }
    }

    &:has(.pc-recommend) .article-card {
      margin-bottom: 0;
    }

    .article-card {
      width: 100%;
      box-sizing: border-box;
      padding-top: 40px;
      margin-bottom: 100px;

      .title-share {
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-width: 0;

        .article-title {
          flex: 1;
          min-width: 0;
          font-size: 36px;
          font-weight: 600;
          color: #222222;
          line-height: 46px;
          overflow-wrap: anywhere;
          word-break: break-all;
        }

        .share-btn {
          flex-shrink: 0;
          position: relative;
          display: flex;
          align-items: center;
          margin-left: 30px;
          cursor: pointer;

          .share-btn-text {
            padding: 9px 15px;
            border: 1px solid #666666;
            border-radius: 4px;
            font-size: 14px;
            line-height: 20px;
            color: #222;
            transition: all 0.2s linear;
            display: flex;
            align-items: center;
            border-radius: 10px;
            border: 1px solid #222;

            &:hover,
            &.active {
              opacity: 0.8;
            }

            &:active {
              opacity: 0.6;
            }

            .fl-icon-fenxiang,
            .fl-icon-icon_fenxiang1 {
              margin-right: 5px;
            }
          }

          .share-wrapper {
            position: absolute;
            right: 0;
            top: 100%;
            z-index: 1;
          }
        }
      }

      .other-info {
        height: 24px;
        margin-top: 15px;
        display: flex;
        align-items: center;

        .author-avatar {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          overflow: hidden;
          border: 1px solid #e5e7eb;
          img {
            width: 100%;
            height: 100%;
          }
        }

        .author-name {
          font-weight: 400;
          font-size: 12px;
          color: #666666;
          line-height: 18px;
        }

        .date {
          font-weight: 400;
          font-size: 12px;
          color: #666666;
          line-height: 18px;
          // margin-left: auto;
        }

        .info {
          flex-shrink: 0;
          font-size: 12px;
          font-weight: 400;
          color: #666666;
          line-height: 18px;
        }

        .divider {
          width: 1px;
          height: 14px;
          background: rgba(0, 0, 0, 0.15);
          margin: 0 10px;
        }

        .column-label-title {
          margin-top: 0px !important;
          display: flex;
          align-items: center;

          .column-label {
            font-weight: 400;
            font-size: 12px;
            color: #666666;
            line-height: 18px;
            margin-right: 5px;
          }

          .column-title {
            font-weight: 400;
            font-size: 12px;
            color: #666666;
            line-height: 18px;
            text-decoration: underline;
            cursor: pointer;
            text-overflow: ellipsis;
            display: inline-block;
            width: 500px;
            white-space: nowrap;
            overflow: hidden;
          }
        }
      }

      .tags {
        margin-top: 15px;
      }

      .article-content {
        font-size: 14px;
        color: #222222;
        line-height: 24px;

        .markdown-area {
          display: flex;

          .divider {
            margin: 40px 0px;
            height: 1px;
            background-color: rgba(0, 0, 0, 0.1);
          }

          .markdown-wrapper {
            width: 725px;
            max-width: 100%;
            min-width: 0;
            margin-right: auto;
            overflow-wrap: anywhere;
            word-break: break-all;

            &.withoutCategory {
              flex-grow: 1;
            }

            #markdown-widget-app .markdown-wrapper {
              background-color: transparent;
            }
          }

          .category-wrapper {
            width: 200px;
            .data {
              height: calc(100% - 61px);
              .title-directory-box {
                position: sticky;
                top: 15px;
                box-sizing: border-box;
                background-color: #fff;

                .title-directory {
                  width: 100%;
                  max-height: calc(100vh - 45px);
                  overflow-y: auto;

                  &::-webkit-scrollbar {
                    width: 0;
                  }

                  .directory-item {
                    width: 100%;
                    padding: 0 8px;
                    box-sizing: border-box;
                    font-size: 14px;
                    color: #999999;
                    line-height: 20px;
                    overflow: hidden;
                    white-space: nowrap;
                    text-overflow: ellipsis;
                    cursor: pointer;
                    transition: all 0.2s linear;

                    &.second {
                      padding-left: 20px;
                    }

                    &.third {
                      padding-left: 40px;
                    }

                    &:hover,
                    &.active {
                      color: #2784ff;
                    }

                    & + .directory-item {
                      margin-top: 15px;
                    }
                  }
                }
              }
            }
          }
        }

        .auth-box {
          width: 100%;
          padding: 110px 0;
          display: flex;
          flex-direction: column;
          align-items: center;

          .auth-link-abnormal {
            width: 72px;
            height: 72px;
          }

          .auth-link-tip {
            font-size: 16px;
            color: #222222;
            line-height: 22px;
            margin-top: 30px;
          }

          .home-btn {
            padding: 9px 20px;
            border-radius: 4px;
            font-size: 14px;
            line-height: 20px;
            background-color: #f2f2f2;
            color: #666;
            margin-top: 30px;
            cursor: pointer;

            &:hover {
              opacity: 0.8;
            }

            &:active {
              opacity: 0.6;
            }
          }
        }

        .lock-box {
          width: 100%;
          padding: 110px 0;
          display: flex;
          flex-direction: column;
          align-items: center;

          .lock {
            width: 48px;
            height: 48px;
          }

          .lock-tip {
            font-size: 16px;
            color: #999999;
            line-height: 22px;
            margin-top: 30px;
          }

          .get-btn {
            padding: 9px 20px;
            border-radius: 4px;
            font-size: 14px;
            line-height: 20px;
            font-weight: bold;
            background-color: #2784ff;
            color: #fff;
            margin-top: 30px;
            cursor: pointer;

            &:hover {
              background-color: #529dff;
            }

            &:active {
              background-color: #2376e5;
            }
          }
        }
      }
    }

    .recommend {
      &.pc-recommend {
        margin-top: 40px;

        .recommend-divider {
          height: 1px;
          background: rgba(0, 0, 0, 0.1);
        }

        .recommend-header {
          margin-top: 40px;
        }
      }

      .recommend-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 40px;

        .recommend-title {
          font-weight: 400;
          font-size: 28px;
          color: #222222;
          line-height: 34px;
        }

        .recommend-more {
          flex-shrink: 0;
          font-weight: 400;
          font-size: 14px;
          color: rgba(34, 34, 34, 1);
          line-height: 18px;
          cursor: pointer;
        }
      }

      .article-list {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 40px;
        margin-top: 0;
        margin-bottom: 40px;
      }
    }
  }

  .reader-fixed-btns {
    position: fixed;
    z-index: 20;

    .back-top-btn {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: #222;
      background: #f2f2f2;
      box-shadow: 0 2px 8px 0 rgba(0, 0, 0, 0.08);

      &:hover {
        background: #e8e8e8;
      }

      .freelog {
        font-size: 18px;
      }
    }
  }

  .reader-weigui {
    &.in-pc {
      width: 965px;
      margin: 0 auto;

      .pre-next-recommend:not(:has(.pc-recommend)) {
        margin-bottom: 100px;
      }
    }

    .detail-weigui-container {
      height: calc(100vh - 148px);
      display: flex;
      justify-content: center;
      align-items: center;

      .content {
        display: flex;
        flex-direction: column;
        align-items: center;
        height: 348px;

        .weigui-icon {
          display: block;
          width: 1em;
          height: 1em;
          font-size: 220px;
          line-height: 1;
          text-align: center;
          opacity: 0.4;
        }

        .txt {
          margin-top: 20px;
          // font-family: PingFangSC, PingFang SC;
          font-weight: 400;
          font-size: 24px;
          color: #222222;
          line-height: 33px;
          text-align: center;
          opacity: 0.4;
        }
      }
    }

    .pre-next-recommend {
      &.in-mobile {
        padding: 30px 20px;
      }

      .recommend {
        width: 100%;
        padding: 30px 0;
        box-sizing: border-box;
        background-color: #fff;

        .recommend-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 30px;

          .recommend-title {
            font-weight: 400;
            font-size: 28px;
            color: #222222;
            line-height: 34px;
          }

          .recommend-more {
            flex-shrink: 0;
            font-weight: 400;
            font-size: 14px;
            color: rgba(34, 34, 34, 1);
            line-height: 18px;
            cursor: pointer;
          }
        }

        .article-list {
          &.in-mobile {
            margin-top: 30px;
          }
          .article-wrapper-v2 {
            margin-bottom: 30px;
          }
          .article-wrapper-v2:last-child {
            border-bottom: none;
            margin-bottom: 0px;
          }
        }
      }

      .mobile-recommend {
        width: 100%;
        box-sizing: border-box;
        background-color: #fff;

        .recommend-title {
          font-size: 16px;
          font-weight: 400;
          color: #222222;
          line-height: 22px;
          margin-bottom: 30px;
        }

        .article-list {
          margin-top: 5px;
          .article-wrapper-v2 {
            margin-bottom: 30px;
          }
          .article-wrapper-v2:last-child {
            border-bottom: none;
            margin-bottom: 0px;
          }
        }
      }
    }
  }
}

.column-label-title {
  margin-top: 30px;

  .column-label {
    font-weight: 400;
    font-size: 12px;
    color: #666666;
    line-height: 18px;
    margin-right: 5px;
  }

  .column-title {
    font-weight: 400;
    font-size: 12px;
    color: #666666;
    line-height: 18px;
    text-decoration: underline;
    cursor: pointer;
  }
}

.prev-next-box {
  display: flex;
  gap: 9px;
  margin-top: 20px;

  .prev-card,
  .next-card {
    flex: 1;
    background: #fafbfc;
    border-radius: 4px;
    padding: 15px 20px;
    position: relative;
    min-height: 80px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-sizing: border-box;
    border: 1px solid transparent;
    cursor: pointer;
    transition: all 0.3s ease;

    &.disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    &:hover:not(.disabled) {
      border: 1px solid #222222;

      .card-icon {
        color: #222222 !important;
      }
    }

    .card-header {
      position: relative;
      display: flex;
      justify-content: space-between;
      align-items: center;
      color: #b0b8c7;
      font-size: 14px;
      margin-bottom: 10px;

      .card-label {
        font-weight: 600;
        font-size: 12px;
        color: #999999;
        line-height: 18px;

        &.left {
          margin-left: auto;
        }
      }

      .card-icon {
        width: 16px;
        height: 16px;
        position: absolute;
        top: 50%;
        right: 0;
        transform: translateY(50%) rotate(270deg);
        border-radius: 3px;
        display: inline-block;
        color: #999999;
        transition: all 0.3s ease;

        &.left {
          position: absolute;
          top: 50%;
          left: 0;
          transform: translateY(50%) rotate(90deg);
        }
      }
    }

    .card-title {
      width: 70%;
      font-size: 14px;
      color: #222;
      font-weight: 600;
      line-height: 20px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;

      &.left {
        margin-left: auto;
        text-align: right;
      }
    }
  }
}

.recommend.pc-recommend {
  width: 100%;
  margin-top: 40px;
  background-color: #fff;

  .recommend-divider {
    height: 1px;
    background: rgba(0, 0, 0, 0.1);
  }

  .recommend-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 40px;
    margin-bottom: 40px;

    .recommend-title {
      font-weight: 400;
      font-size: 28px;
      color: #222222;
      line-height: 34px;
    }

    .recommend-more {
      flex-shrink: 0;
      font-weight: 400;
      font-size: 14px;
      color: rgba(34, 34, 34, 1);
      line-height: 18px;
      cursor: pointer;
    }
  }

  .article-list {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 40px;
    margin-top: 0;
    margin-bottom: 40px;
  }
}
</style>
