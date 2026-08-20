using System;
using System.IO;
using ThiefGame.Runtime;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace ThiefGame.Editor
{
    // batchmode から縦切り版の Scene とローカル Build を作るための入口。
    // 灰箱の中身は GameBootstrap が実行時に組み立てるので、Scene は空 + Bootstrap 1個でよい。
    public static class PrototypeBuilder
    {
        private const string ScenePath = "Assets/Scenes/VerticalSlice.unity";
        private const string WebGlOutput = "Builds/WebGL";

        [MenuItem("Thief Game/Create Vertical Slice Scene")]
        public static void CreateVerticalSliceScene()
        {
            Directory.CreateDirectory("Assets/Scenes");
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            scene.name = "VerticalSlice";
            new GameObject("GameBootstrap", typeof(GameBootstrap));
            if (!EditorSceneManager.SaveScene(scene, ScenePath))
                throw new InvalidOperationException("Scene の保存に失敗した: " + ScenePath);

            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            PlayerSettings.companyName = "Local Prototype";
            PlayerSettings.productName = "Thief Infiltration - Vertical Slice";
            PlayerSettings.bundleVersion = "0.1.0";
            PlayerSettings.defaultScreenWidth = 1280;
            PlayerSettings.defaultScreenHeight = 720;
            AssetDatabase.SaveAssets();
            Debug.Log("SCENE_OK " + ScenePath);
        }

        [MenuItem("Thief Game/Build WebGL")]
        public static void BuildWebGl()
        {
            CreateVerticalSliceScene();

            // 圧縮を切るのは、Build フォルダを素の HTTP サーバーで開けるようにするため。
            // Brotli/gzip のままだと Content-Encoding を返さないサーバーで読み込みが失敗する。
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.decompressionFallback = false;

            Directory.CreateDirectory(WebGlOutput);
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = Path.GetFullPath(WebGlOutput),
                target = BuildTarget.WebGL,
                options = BuildOptions.Development,
            });
            if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded)
                throw new InvalidOperationException("WebGL build に失敗した: " + report.summary.result);
            Debug.Log($"BUILD_OK {WebGlOutput} size={report.summary.totalSize}");
        }

        // 再開メモに記録済みのコマンドが参照する名前。batchmode の終了コードを確定させるため、
        // -quit に任せず自分で Exit する（成功0 / 失敗1）。
        public static void CreateSceneAndQuit() => RunAndQuit(CreateVerticalSliceScene);

        public static void BuildWebGLAndQuit() => RunAndQuit(BuildWebGl);

        private static void RunAndQuit(Action step)
        {
            try
            {
                step();
                EditorApplication.Exit(0);
            }
            catch (Exception error)
            {
                Debug.LogError("FAILED " + error);
                EditorApplication.Exit(1);
            }
        }
    }
}
