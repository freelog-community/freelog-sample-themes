<!-- 首页 -->

<template>
  <div class="home-wrapper" @click="sortPopupShow = false">
    <!-- mobile -->
    <div class="mobile-home-banner" v-if="inMobile">
      <div class="header-other-info">
        <div class="blogger-avatar" v-if="banner">
          <img :src="banner" alt="博客banner" class="avatar-img" />
        </div>
      </div>

      <div class="header-blog-info">
        <div class="blog-title" v-if="nodeTitle" @click="blogInfoPopupShow = true">
          {{ nodeTitle }}
        </div>
        <div
          class="blog-desc"
          v-if="nodeShortDescription"
          v-html="nodeShortDescriptionComputed"
          @click="blogInfoPopupShow = true"
        ></div>
        <div class="tags" :class="{ 'margin-top0': !nodeTitle && !nodeShortDescription }">
          <div
            class="category-btn"
            :class="{ disabled: myLoading }"
            v-for="item in tagsList"
            :key="item"
            @click="selectTag(item)"
          >
            {{ item }}
          </div>
        </div>
      </div>
      <transition name="fade">
        <div class="blog-info-popup" @click="blogInfoPopupShow = false" v-if="blogInfoPopupShow">
          <div class="blog-title">{{ nodeTitle }}</div>
          <div class="blog-desc" v-html="nodeShortDescriptionComputed"></div>
        </div>
      </transition>
    </div>

    <div class="mobile-home-body" v-if="inMobile">
      <!-- 移动端所有文章 -->
      <template v-if="displayListData?.length">
        <div class="header">
          <div class="sort">
            最近发布
            <!-- {{ createDateSortType === "-1" ? "最近发布" : "最早发布" }}
          <i class="freelog fl-icon-zhankaigengduo"></i>

          <transition name="slide-down-scale">
            <div class="sort-popup" @click.stop v-show="sortPopupShow">
              <div class="sort-popup-body">
                <div
                  class="user-box-btn"
                  @click="
                    sort('-1');
                    sortPopupShow = false;
                  "
                >
                  最近发布
                </div>
                <div
                  class="user-box-btn"
                  @click="
                    sort('1');
                    sortPopupShow = false;
                  "
                >
                  最早发布
                </div>
              </div>
            </div>
          </transition> -->
          </div>

          <div class="router-btn">
            <span @click="switchPage('/blog')">所有作品</span>
            <img class="arrow" src="../assets/images/home-arrow.png" />
          </div>
        </div>

        <my-loader v-if="loading" />

        <template v-if="!loading">
          <div class="article-list">
            <my-article-v2
              :data="item"
              v-for="item in displayListData.slice(0, 5)"
              :key="item.exhibitId"
            />
          </div>
          <div className="tip" v-show="total === 0 || availableListData?.length === 0">
            当前节点暂无任何数据，请稍后查看
          </div>
        </template>

        <div class="view-all-btn" @click="switchPage('/blog')">查看所有作品</div>
      </template>

      <!-- 移动端专栏 -->
      <template v-if="displayListCollectionData?.length">
        <div class="header column-border">
          <div class="sort">连载 & 专栏</div>

          <div class="router-btn">
            <span @click="switchPage('/column')">所有专栏</span>
            <img class="arrow" src="../assets/images/home-arrow.png" />
          </div>
        </div>

        <div class="article-list">
          <my-article-v2
            :data="item"
            v-for="item in displayListCollectionData.slice(0, 5)"
            :key="item.exhibitId"
          />
        </div>

        <div class="view-all-btn" @click="switchPage('/column')">查看所有专栏</div>
      </template>
    </div>

    <!-- PC -->
    <div class="home-body" v-if="!inMobile">
      <home-float-menu />

      <template
        v-if="
          $route.path === '/home' &&
          (banner || nodeTitle || nodeShortDescription || tagsList?.length)
        "
      >
        <!-- 博客信息 -->
        <div class="header-blog-info">
          <div class="blogger-avatar" v-if="banner">
            <img :src="banner" alt="博客banner" class="avatar-img" />
          </div>

          <div class="info-content" :class="{ noBg: !banner }">
            <div class="title-signcount" v-if="nodeTitle">
              <div class="blog-title" :title="nodeTitle">{{ nodeTitle }}</div>
              <!-- <div class="sign-count">总签约量：{{ signCount }}人</div> -->
            </div>
            <div
              class="blog-desc"
              v-if="nodeShortDescription"
              v-html="nodeShortDescriptionComputed"
              :title="nodeShortDescription"
            ></div>
            <div
              class="tags"
              :class="{ 'margin-top0': !nodeTitle && !nodeShortDescription }"
              v-if="tagsList?.length"
            >
              <div
                class="category-btn"
                :class="{ disabled: myLoading }"
                v-for="item in tagsList"
                :key="item"
                @click="selectTag(item)"
              >
                {{ item }}
              </div>
            </div>
          </div>

          <div class="model" v-if="banner"></div>
        </div>
      </template>

      <div
        class="header"
        v-if="!searchData.keywords && listData?.length && availableListData?.length"
      >
        <div class="sort" :class="{ disabled: myLoading }" v-if="availableListData?.length">
          <!-- {{ createDateSortType === "-1" ? "最近发布" : "最早发布" }}
          <i class="freelog fl-icon-zhankaigengduo"></i>

          <transition name="slide-down-scale">
            <div class="sort-popup" v-show="sortPopupShow">
              <div class="sort-popup-body">
                <div class="user-box-btn" @click="sort('-1')">最近发布</div>
                <div class="user-box-btn" @click="sort('1')">最早发布</div>
              </div>
            </div>
          </transition> -->
          最近发布
        </div>

        <div class="blog-count" v-if="availableListData?.length >= 4">
          <!-- <span>博客总数{{ isAllLoaded ? availableListData?.length : "" }}</span> -->
          <span @click="switchPage('/blog')">查看全部</span>
        </div>
      </div>

      <my-loader v-if="loading" />

      <template v-if="!loading">
        <div class="article-list" v-if="displayListData?.length">
          <my-article-v2 :data="item" v-for="item in displayListData" :key="item.exhibitId" />
        </div>
        <div
          className="tip"
          v-show="
            total === 0 ||
            (availableListData?.length === 0 && displayListCollectionData?.length === 0)
          "
        >
          当前节点暂无任何数据，请稍后查看
        </div>
        <!-- <div className="tip no-more" v-show="listData.length !== 0 && listData.length === total">
          — 已加载全部 —
        </div> -->
      </template>

      <div
        class="header-collection"
        :class="{ 'no-recent': !availableListData?.length }"
        v-if="displayListCollectionData?.length"
      >
        <span class="collection-title">连载 & 专栏</span>
        <div class="collection-count" v-if="collectionsData?.length >= 4">
          <!-- <span>专栏总数{{ collectionsData?.length }}</span> -->
          <span @click="switchPage('/column')">查看全部</span>
        </div>
      </div>

      <template v-if="!loading && displayListCollectionData?.length">
        <div class="article-list">
          <my-article-v2
            :data="item"
            v-for="item in displayListCollectionData"
            :key="item.exhibitId"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<script lang="ts">
import {
  defineAsyncComponent,
  reactive,
  toRefs,
  watch,
  computed,
  ref,
  onMounted,
  onUnmounted,
  watchEffect,
  onBeforeMount
} from "vue";
import { useGetList, useMyRouter, useMyScroll } from "../utils/hooks";
import { useStore } from "vuex";
import { freelogApp } from "freelog-runtime";

export default {
  name: "home",

  components: {
    "my-loader": defineAsyncComponent(() => import("../components/loader.vue")),
    "my-article-v2": defineAsyncComponent(() => import("../components/article-v2.vue")),
    "home-float-menu": defineAsyncComponent(() => import("../components/home-float-menu.vue"))
  },

  setup() {
    const nodeInfo = freelogApp.nodeInfo;

    const store = useStore();
    const { scrollTo } = useMyScroll();
    const rawTags = (nodeInfo as any)?.exhibitMatchTags;
    const tagsList: string[] = Array.isArray(rawTags)
      ? rawTags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : typeof rawTags === "string" && rawTags.trim()
      ? rawTags
          .split(",")
          .map((tag: string) => tag.trim())
          .filter(Boolean)
      : [];
    const { query, route, switchPage } = useMyRouter();
    const datasOfGetList = useGetList();

    const data = reactive({
      sortPopupShow: false,
      createDateSortType: "-1",
      searchData: { sort: "resourceFirstVersionReleaseDate:-1" } as {
        keywords?: string;
        tags?: string;
        sort?: string;
      },
      blogInfoPopupShow: false,
      isInitial: true
    });
    const isAllLoaded = ref(false);

    const maxShowCount = ref(window.innerWidth >= 1300 ? 8 : 6);

    // 防抖定时器
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    // 防抖函数
    const debounce = (func: any, delay: number) => {
      return (...args: any[]) => {
        if (debounceTimer) {
          clearTimeout(debounceTimer);
        }
        debounceTimer = setTimeout(() => {
          func.apply(this, args);
        }, delay);
      };
    };

    // 防抖的获取数据函数
    const debouncedGetList = debounce((searchData: any) => {
      datasOfGetList.getList(searchData);
    }, 300); // 300ms 防抖延迟

    const banner = computed(() => {
      return (nodeInfo as any)?.coverImage || "";
    });

    const inMobile = computed(() => {
      return store.state.inMobile;
    });

    const availableListData = computed(() => {
      return datasOfGetList.listData.value.filter(
        (ele: any) =>
          ele.articleInfo.articleType === 1 && [0, 4].includes(ele.defaulterIdentityType)
      );
    });

    const collectionsData = computed(() => {
      return datasOfGetList.listData.value.filter(
        (ele: any) =>
          [2, 3].includes(ele.articleInfo.articleType) &&
          (ele.articleInfo.resourceType.includes("专栏") ||
            ele.articleInfo.resourceType.includes("连载漫画") ||
            ele.articleInfo.resourceType.includes("连载小说")) &&
          ele.articleInfo.status === 1 &&
          [0, 4].includes(ele.defaulterIdentityType!)
      );
    });

    const nodeShortDescriptionComputed = computed(() => {
      return nodeInfo.nodeShortDescription?.replaceAll("\n", "<br />");
    });

    const displayListData = computed(() => availableListData.value.slice(0, maxShowCount.value));
    const displayListCollectionData = computed(() =>
      collectionsData.value.slice(0, maxShowCount.value)
    );

    const updateMaxShowCount = () => {
      maxShowCount.value = window.innerWidth >= 1300 ? 8 : 6;
    };

    const methods = {
      /** 排序 */
      sort(sortType: string) {
        if (data.createDateSortType === sortType) return;

        data.createDateSortType = sortType;
        data.searchData.sort = `createDate:${sortType}`;
        datasOfGetList.getList(data.searchData, true);
      },

      /** 清除搜索 */
      clearSearch() {
        data.searchData = { sort: "createDate:-1" };
        switchPage("/home");
      },

      /** 筛选标签, 跳转搜索结果页 */
      selectTag(tag: string) {
        const { keywords } = data.searchData;
        const query: { keywords?: string; tags?: string } = {};
        if (tag) query.tags = tag;
        if (keywords) query.keywords = keywords;
        switchPage("/search", query);
      }
    };

    watchEffect(() => {
      if (
        datasOfGetList.listData.value.length &&
        datasOfGetList.listData.value.length === datasOfGetList.total.value
      ) {
        isAllLoaded.value = true;
      }

      if (datasOfGetList.listData.value.length < datasOfGetList.total.value) {
        // 使用防抖函数来避免频繁请求
        debouncedGetList(data.searchData);
      }
    });

    watch(
      () => query.value,
      () => {
        if (route.path !== "/home") return;
        if (
          data.searchData.keywords === query.value.keywords &&
          data.searchData.tags === query.value.tags
        )
          return;

        getData();
      }
    );

    /** 获取展品列表 */
    const getData = () => {
      data.searchData = { ...query.value, sort: data.searchData.sort };
      datasOfGetList.clearData();
      datasOfGetList.getList(data.searchData, true);
    };

    onMounted(() => {
      window.addEventListener("resize", updateMaxShowCount);
    });

    onUnmounted(() => {
      window.removeEventListener("resize", updateMaxShowCount);
      // 清理防抖定时器
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
    });

    onBeforeMount(() => {
      scrollTo(0, "auto");
      getData();
    });

    return {
      ...nodeInfo,
      tagsList,
      ...datasOfGetList,
      ...toRefs(data),
      ...methods,
      banner,
      inMobile,
      availableListData,
      nodeShortDescriptionComputed,
      switchPage,
      displayListData,
      displayListCollectionData,
      collectionsData,
      isAllLoaded
    };
  }
};
</script>

<style lang="scss" scoped>
.home-wrapper {
  position: relative;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;

  // mobile
  .mobile-home-banner {
    width: 100%;
    .header-other-info {
      width: 100%;
      .blogger-avatar {
        width: 100%;
        height: calc((100vw - 0px) * 0.44);
        box-sizing: border-box;

        .avatar-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
      }
    }

    .header-blog-info {
      background-color: #f7f7f7;
      padding: 20px;
      padding-bottom: 30px;

      .blog-title {
        font-size: 30px;
        font-weight: 600;
        color: #222222;
        line-height: 36px;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
      }

      .blog-desc {
        font-weight: 400;
        font-size: 14px;
        color: #222222;
        line-height: 20px;
        margin-top: 15px;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
        overflow: hidden;
        white-space: pre-wrap;
      }

      .tags {
        display: flex;
        flex-wrap: wrap;
        gap: 2px 10px;
        margin-top: 15px;

        &.margin-top0 {
          margin-top: 0px;
        }

        .category-btn {
          position: relative;
          padding: 2px 8px;
          box-sizing: border-box;
          font-size: 14px;
          color: #aaa;
          line-height: 20px;
          border-radius: 12px;
          border: 1px solid #aaa;
          margin-bottom: 2px;
          cursor: pointer;
          transition: all 0.2s linear;

          &:hover {
            opacity: 0.7;
          }

          &:active {
            opacity: 0.7;
          }
        }
      }
    }

    .blog-info-popup {
      position: fixed;
      left: 0;
      top: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.8);
      padding: 30px 20px;
      box-sizing: border-box;
      overflow-y: auto;
      z-index: 1;

      .blog-title {
        font-size: 24px;
        font-weight: 600;
        color: #ffffff;
        line-height: 30px;
      }

      .blog-desc {
        font-size: 14px;
        color: #ffffff;
        line-height: 20px;
        margin-top: 20px;
        white-space: pre-wrap;
      }
    }
  }

  .mobile-home-body {
    width: 100%;
    padding: 0 20px;
    box-sizing: border-box;

    .header {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 30px 0;

      &.column-border {
        border-top: 1px solid rgba(0, 0, 0, 0.1);
      }

      .sort {
        position: relative;
        font-size: 20px;
        font-weight: 600;
        line-height: 26px;
        display: flex;
        align-items: center;

        .freelog {
          font-size: 12px;
          width: 12px;
          height: 7px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-left: 5px;
          transform: rotate(90deg);
        }

        .sort-popup {
          position: absolute;
          left: 0;
          top: 100%;
          padding-top: 5px;
          z-index: 1;

          .sort-popup-body {
            width: 118px;
            background: #ffffff;
            box-shadow: 0px 2px 5px 0px rgba(0, 0, 0, 0.2);
            padding: 10px 0;

            .user-box-btn {
              width: 100%;
              height: 40px;
              padding: 0 20px;
              box-sizing: border-box;
              font-size: 14px;
              line-height: 40px;
              cursor: pointer;
            }
          }
        }
      }

      .router-btn {
        display: flex;
        align-items: center;
        line-height: 22px;
        font-weight: 600;
        font-size: 14px;
        color: #222222;
        line-height: 20px;

        .arrow {
          width: 7px;
          height: 13px;
          margin-left: 5px;
        }
      }

      .box-title {
        font-size: 16px;
        color: #999999;
        line-height: 22px;
      }

      .text-btn {
        display: flex;
        align-items: center;

        .freelog {
          font-size: 18px;
        }

        .filter-label {
          font-size: 16px;
          line-height: 22px;
          margin-left: 5px;
        }
      }
    }

    .view-all-btn {
      font-weight: 600;
      font-size: 14px;
      color: #222222;
      line-height: 20px;
      margin: 30px 0 50px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .tip {
      width: 100%;
      text-align: center;
      font-size: 16px;
      line-height: 22px;
      color: #999;
      margin-top: 55px;

      &.no-more {
        font-size: 14px;
        line-height: 20px;
        margin: 50px 0;
      }
    }

    .modal {
      position: fixed;
      left: 0;
      top: 0;
      right: 0;
      bottom: 0;
      background-color: rgba(0, 0, 0, 0.4);
      z-index: 101;
    }

    .filter-box-body {
      position: fixed;
      left: 0;
      top: 0;
      bottom: 0;
      width: 340px;
      background: #ffffff;
      border-radius: 0px 10px 10px 0px;
      padding: 0 20px;
      box-sizing: border-box;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      z-index: 101;

      .filter-box-header {
        position: relative;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 26px;

        .header-title {
          font-size: 16px;
          font-weight: 600;
          color: #222222;
          line-height: 22px;
        }

        .close-btn {
          width: 22px;
          height: 22px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-right: 6px;

          .freelog {
            font-size: 12px;
            color: #333;
            display: flex;
            align-items: center;
            justify-content: center;
          }
        }
      }

      .tags-box {
        width: 100%;
        flex: 1;
        display: flex;
        flex-direction: column;
        margin-top: 30px;
        padding-left: 12px;
        box-sizing: border-box;

        .tags-box-list {
          width: 100%;
          display: flex;
          flex-wrap: wrap;
          margin-top: 15px;
        }

        .tag {
          width: fit-content;
          height: 38px;
          border-radius: 38px;
          padding: 9px 15px;
          box-sizing: border-box;
          background: #ebecf0;
          font-size: 14px;
          color: #575e6a;
          line-height: 20px;
          margin: 0 5px 15px;
          cursor: pointer;

          &.active {
            background-color: #0f2027;
            color: #fff;
          }
        }
      }
    }
    .article-list {
      .article-wrapper-v2 {
        margin-bottom: 30px;
      }
      .article-wrapper-v2:last-child {
        border-bottom: none;
        margin-bottom: 0px;
      }
    }
  }

  // PC
  .home-body {
    width: 90%;
    min-width: 965px;
    max-width: 1600px;
    padding-bottom: 48px;

    .header-blog-info {
      position: relative;
      min-height: 304px;
      overflow: hidden;

      // &.withoutTitleBg {
      //   min-height: 100px;
      // }

      .blogger-avatar {
        width: 100%;
        aspect-ratio: 16 / 7;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.4);
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;

        .avatar-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
      }

      .model {
        position: absolute;
        left: 0;
        top: 0;
        z-index: 0;
        height: 100%;
        width: 100%;
        border-radius: 10px;
        // background-image: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.4) 100%);
      }

      .info-content {
        box-sizing: border-box;
        width: calc(100% - 50px);
        position: absolute;
        left: 50px;
        bottom: 50px;
        height: fit-content;
        padding-right: 50px;
        z-index: 1;

        &.noBg {
          top: 50%;
          left: 0px;
          transform: translateY(-50%);

          .blog-title {
            color: #222222 !important;
          }

          .blog-desc {
            color: #222 !important;
          }

          .category-btn {
            color: #666666 !important;
            border-color: #666666 !important;
          }
        }

        .title-signcount {
          width: 100%;
          display: flex;
          align-items: center;

          .blog-title {
            height: 84px;
            max-width: 100%;
            font-size: 60px;
            font-weight: 400;
            line-height: 84px;
            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
            color: #ffffff;
          }

          .sign-count {
            flex-shrink: 0;
            height: 28px;
            line-height: 28px;
            padding: 0 8px;
            background: rgba(0, 0, 0, 0.1);
            border-radius: 4px;
            font-size: 12px;
            font-weight: 600;
            color: rgba(255, 255, 255, 0.8);
            margin-left: 15px;
          }
        }

        .blog-desc {
          font-size: 20px;
          font-weight: 400;
          color: #fff;
          line-height: 28px;
          margin-top: 20px;
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          overflow: hidden;
        }

        .tags {
          display: flex;
          flex-wrap: wrap;
          height: 22px;
          overflow: hidden;
          margin-top: 30px;

          &.margin-top0 {
            margin-top: 0px;
          }

          .category-btn {
            flex-shrink: 0;
            position: relative;
            padding: 0 8px;
            box-sizing: border-box;
            font-size: 12px;
            color: #fff;
            line-height: 20px;
            border-radius: 12px;
            border: 1px solid #ffffff;
            cursor: pointer;
            transition: all 0.2s linear;
            z-index: 1;
            max-width: 250px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;

            &:hover {
              opacity: 0.7;
            }

            &:active {
              opacity: 0.7;
            }

            & + .category-btn {
              margin-left: 10px;
            }
          }
        }
      }
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 28px;
      line-height: 36px;
      padding: 40px 0px;
      margin-top: 40px;

      .sort {
        position: relative;
        width: fit-content;
        display: flex;
        align-items: center;
        font-size: 28px;
        font-weight: 600;
        color: #222222;
        line-height: 34px;
        // cursor: pointer;

        .freelog {
          font-size: 12px;
          width: 12px;
          height: 7px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-left: 5px;
          transform: rotate(90deg);
        }

        .sort-popup {
          position: absolute;
          left: 0;
          top: 100%;
          padding-top: 5px;
          z-index: 1;

          .sort-popup-body {
            width: 118px;
            background: #ffffff;
            box-shadow: 0px 2px 5px 0px rgba(0, 0, 0, 0.2);
            padding: 10px 0;

            .user-box-btn {
              width: 100%;
              height: 40px;
              padding: 0 20px;
              box-sizing: border-box;
              font-size: 14px;
              line-height: 40px;
              cursor: pointer;
            }
          }
        }
      }

      .blog-count {
        font-weight: 400;
        font-size: 14px;
        color: #000000;
        line-height: 18px;
        flex-shrink: 0;
        color: rgba(34, 34, 34, 1);

        span:nth-child(1) {
          // margin-left: 10px;
          cursor: pointer;

          &:hover {
            // color: rgba(0, 0, 0, 1);
          }
        }
      }
    }

    .article-list {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 30px;
      margin-bottom: 80px;
    }

    .tip {
      width: 100%;
      text-align: center;
      font-size: 16px;
      line-height: 22px;
      color: #999;
      margin-top: 55px;

      &.no-more {
        font-size: 14px;
        line-height: 20px;
        margin: 100px 0px;
      }
    }

    .header-collection {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 40px;

      // 最近发布不渲染时，补上它原本的上间距（margin-top 40 + padding-top 40）
      &.no-recent {
        margin-top: 80px;
      }

      .collection-title {
        font-weight: 600;
        font-size: 28px;
        color: #222222;
        line-height: 34px;
      }

      .collection-count {
        font-weight: 400;
        font-size: 14px;
        color: rgba(34, 34, 34, 1);
        line-height: 18px;
        flex-shrink: 0;

        span:nth-child(1) {
          // margin-left: 10px;
          cursor: pointer;

          &:hover {
            // color: rgba(0, 0, 0, 1);
          }
        }
      }
    }
  }
}

@media screen and (min-width: 1300px) {
  .article-list {
    grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
  }
}
</style>
